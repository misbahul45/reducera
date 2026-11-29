from __future__ import annotations

import base64
import hashlib
import importlib
import time
from unittest.mock import MagicMock

import jwt
import pytest

from config import task_queue
from config.envs import ENVS
from config.task_queue import (
    CHAT_QUEUE,
    DEFAULT_QUEUE,
    TASKS,
    InlineBackend,
    QStashBackend,
    TaskContext,
    TaskQueueError,
    TaskRejected,
    get_backend,
    reset_backend,
    task,
    task_url,
    verify_qstash_signature,
)

WORKER_MODULES = ("v1.learning.workers", "v1.resources.workers", "v1.users_steps.workers")
CHAT_TASKS = ("v1.learning.generate_new_content", "v1.learning.run_chat_action")
HEAVY_TASKS = (
    "v1.learning.generate_content_material",
    "v1.user_steps.generate_personality_quiz",
    "v1.resources.workers.extract_task",
    "v1.resources.workers.embedding_task",
)
CURRENT_KEY = "current-signing-key"
NEXT_KEY = "next-signing-key"


@pytest.fixture(autouse=True)
def isolated_backend():
    reset_backend(None)
    yield
    reset_backend(None)


@pytest.fixture
def settings(monkeypatch):
    values = {
        "AI_API_PUBLIC_URL": "https://ai.example.com/",
        "QSTASH_TOKEN": "token",
        "QSTASH_URL": "",
        "QSTASH_CURRENT_SIGNING_KEY": CURRENT_KEY,
        "QSTASH_NEXT_SIGNING_KEY": NEXT_KEY,
        "QSTASH_CHAT_PARALLELISM": 7,
        "TASK_BACKEND": "inline",
    }
    for key, value in values.items():
        monkeypatch.setitem(ENVS, key, value)
    return values


def load_workers():
    for module in WORKER_MODULES:
        importlib.import_module(module)


def test_chat_replies_and_chat_actions_have_a_queue_of_their_own():
    load_workers()

    assert {TASKS[name].queue for name in CHAT_TASKS} == {CHAT_QUEUE}


def test_heavy_background_work_never_shares_the_chat_queue():
    load_workers()

    assert {TASKS[name].queue for name in HEAVY_TASKS} == {DEFAULT_QUEUE}


def test_every_registered_task_is_on_a_known_queue():
    load_workers()

    names = [name for name in TASKS if name.startswith("v1.")]

    assert set(CHAT_TASKS + HEAVY_TASKS) <= set(names)
    assert {TASKS[name].queue for name in names} <= {DEFAULT_QUEUE, CHAT_QUEUE}


def test_a_chat_action_is_attempted_once_and_the_rest_can_retry():
    load_workers()

    assert TASKS["v1.learning.run_chat_action"].max_retries == 0
    assert TASKS["v1.learning.generate_new_content"].max_retries == 3


def test_run_calls_the_function_directly_and_execute_adds_the_context_only_when_wanted():
    plain = task(name="test.plain")(lambda value, extra=0: value + extra)
    aware = task(name="test.aware", context=True)(lambda context, value: (context.retried, value))
    context = TaskContext(retried=2, max_retries=3)

    assert plain.run(1, extra=2) == 3
    assert plain.execute([1], {"extra": 2}, context) == 3
    assert aware.execute([5], {}, context) == (2, 5)


def test_the_last_attempt_is_known_from_the_context():
    assert TaskContext(retried=2, max_retries=3).last_attempt is False
    assert TaskContext(retried=3, max_retries=3).last_attempt is True


def test_delay_publishes_json_safe_arguments_through_the_active_backend():
    backend = MagicMock()
    backend.publish.return_value = task_queue.TaskHandle("m-1")
    reset_backend(backend)
    job = task(name="test.delayed")(lambda *args, **kwargs: None)

    handle = job.delay("a", 2, flag=True)

    assert handle.id == "m-1"
    backend.publish.assert_called_once_with(job, ["a", 2], {"flag": True})


def inline(backoff=0.0):
    return InlineBackend(workers=1, backoff_seconds=backoff)


def test_the_inline_backend_retries_a_failing_task_up_to_its_limit():
    calls = []

    def flaky(value):
        calls.append(value)
        raise RuntimeError("down")

    job = task(name="test.flaky", retries=2)(flaky)

    inline()._run(job, ["x"], {}, "m")

    assert calls == ["x", "x", "x"]


def test_the_inline_backend_stops_at_the_first_success():
    attempts = []

    def eventually(context, value):
        attempts.append(context.retried)
        if context.retried < 1:
            raise RuntimeError("once")

    job = task(name="test.eventually", retries=3, context=True)(eventually)

    inline()._run(job, ["x"], {}, "m")

    assert attempts == [0, 1]


def test_the_inline_backend_never_retries_a_rejected_task():
    calls = []

    def refuse():
        calls.append(1)
        raise TaskRejected("bad payload")

    job = task(name="test.refuse", retries=3)(refuse)

    inline()._run(job, [], {}, "m")

    assert calls == [1]


def test_the_inline_backend_hands_back_a_message_id_and_runs_the_task():
    done = []
    job = task(name="test.runs")(lambda value: done.append(value))
    backend = inline()

    handle = backend.publish(job, ["v"], {})
    backend.pool.shutdown(wait=True)

    assert handle.id and done == ["v"]


def test_the_task_url_is_built_from_the_public_base_url(settings):
    assert task_url("v1.learning.run_chat_action") == "https://ai.example.com/ai/v1/tasks/v1.learning.run_chat_action"


def test_the_task_url_needs_a_public_base_url(settings, monkeypatch):
    monkeypatch.setitem(ENVS, "AI_API_PUBLIC_URL", "")

    with pytest.raises(TaskQueueError):
        task_url("x")


def qstash_backend():
    client = MagicMock()
    client.message.publish_json.return_value = MagicMock(message_id="msg-default")
    client.message.enqueue_json.return_value = MagicMock(message_id="msg-chat")
    return QStashBackend(client), client


def test_a_default_task_is_published_to_its_url_with_its_retry_limit(settings):
    backend, client = qstash_backend()
    job = task(name="test.default", retries=3)(lambda: None)

    handle = backend.publish(job, [1], {"a": 2})

    assert handle.id == "msg-default"
    client.message.publish_json.assert_called_once_with(
        url="https://ai.example.com/ai/v1/tasks/test.default",
        body={"args": [1], "kwargs": {"a": 2}},
        retries=3,
    )
    client.message.enqueue_json.assert_not_called()


def test_a_chat_task_goes_through_the_chat_queue_which_is_created_once(settings):
    backend, client = qstash_backend()
    job = task(name="test.chat", queue=CHAT_QUEUE, retries=0)(lambda: None)

    first = backend.publish(job, [], {})
    backend.publish(job, [], {})

    assert first.id == "msg-chat"
    client.queue.upsert.assert_called_once_with(CHAT_QUEUE, parallelism=7)
    assert client.message.enqueue_json.call_count == 2
    assert client.message.enqueue_json.call_args.kwargs["queue"] == CHAT_QUEUE
    assert client.message.enqueue_json.call_args.kwargs["retries"] == 0
    client.message.publish_json.assert_not_called()


def test_the_qstash_backend_needs_a_token_to_build_its_client(settings, monkeypatch):
    monkeypatch.setitem(ENVS, "QSTASH_TOKEN", "")
    job = task(name="test.notoken")(lambda: None)

    with pytest.raises(TaskQueueError):
        QStashBackend().publish(job, [], {})


def test_the_backend_follows_the_setting_and_is_reused(settings, monkeypatch):
    first = get_backend()
    assert isinstance(first, InlineBackend) and get_backend() is first

    reset_backend(None)
    monkeypatch.setitem(ENVS, "TASK_BACKEND", "qstash")
    assert isinstance(get_backend(), QStashBackend)


def test_an_unknown_backend_is_refused(settings, monkeypatch):
    monkeypatch.setitem(ENVS, "TASK_BACKEND", "celery")

    with pytest.raises(TaskQueueError):
        get_backend()


def signed(body: bytes, url: str, key: str = CURRENT_KEY, **overrides) -> str:
    now = int(time.time())
    digest = base64.urlsafe_b64encode(hashlib.sha256(body).digest()).decode().rstrip("=")
    claims = {"iss": "Upstash", "sub": url, "iat": now, "nbf": now, "exp": now + 300, "jti": "j", "body": digest}
    claims.update(overrides)
    return jwt.encode(claims, key, algorithm="HS256")


URL = "https://ai.example.com/ai/v1/tasks/x"
BODY = b'{"args":[1],"kwargs":{}}'


def test_a_genuine_signature_is_accepted(settings):
    assert verify_qstash_signature(BODY, signed(BODY, URL), URL) is True


def test_a_signature_made_with_the_next_key_is_accepted_during_rotation(settings):
    assert verify_qstash_signature(BODY, signed(BODY, URL, key=NEXT_KEY), URL) is True


def test_a_signature_from_another_key_is_refused(settings):
    assert verify_qstash_signature(BODY, signed(BODY, URL, key="other-key"), URL) is False


def test_a_tampered_body_is_refused(settings):
    assert verify_qstash_signature(BODY + b" ", signed(BODY, URL), URL) is False


def test_a_signature_for_another_url_is_refused(settings):
    assert verify_qstash_signature(BODY, signed(BODY, "https://evil.example/x"), URL) is False


def test_an_expired_signature_is_refused(settings):
    stale = int(time.time()) - 600
    assert verify_qstash_signature(BODY, signed(BODY, URL, exp=stale, nbf=stale - 10), URL) is False


def test_a_missing_signature_or_missing_keys_refuse_everything(settings, monkeypatch):
    assert verify_qstash_signature(BODY, None, URL) is False
    assert verify_qstash_signature(BODY, "", URL) is False

    monkeypatch.setitem(ENVS, "QSTASH_CURRENT_SIGNING_KEY", "")
    assert verify_qstash_signature(BODY, signed(BODY, URL), URL) is False
