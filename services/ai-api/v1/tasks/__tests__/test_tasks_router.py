from __future__ import annotations

import base64
import hashlib
import json
import time
from unittest.mock import patch

import jwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from config.envs import ENVS
from config import redis_client
from config.task_queue import TaskRejected, task
from v1.tasks.router import router

KEY = "current-signing-key"
NEXT = "next-signing-key"
BASE = "https://ai.example.com"
RUNS: list[tuple[int, list, dict]] = []


@task(name="test.router.echo", retries=3, context=True)
def echo(context, *args, **kwargs):
    RUNS.append((context.retried, list(args), dict(kwargs)))
    return "ok"


@task(name="test.router.reject")
def reject():
    raise TaskRejected("payload is unsafe")


@task(name="test.router.fail")
def fail():
    raise RuntimeError("model down")


class FakeRedis:
    def __init__(self, fail=False):
        self.keys = {}
        self.fail = fail

    def set(self, key, value, nx=False, ex=None):
        if self.fail:
            raise RuntimeError("redis down")
        if nx and key in self.keys:
            return None
        self.keys[key] = value
        return True


@pytest.fixture(autouse=True)
def no_redis():
    redis_client.configure_redis_client(None)
    yield
    redis_client.configure_redis_client(None)


@pytest.fixture
def client(monkeypatch):
    for key, value in {
        "AI_API_PUBLIC_URL": BASE,
        "QSTASH_CURRENT_SIGNING_KEY": KEY,
        "QSTASH_NEXT_SIGNING_KEY": NEXT,
    }.items():
        monkeypatch.setitem(ENVS, key, value)
    RUNS.clear()
    app = FastAPI()
    app.include_router(router, prefix=f"/ai/{ENVS['APP_VERSION']}")
    return TestClient(app, raise_server_exceptions=False)


def url(name: str) -> str:
    return f"{BASE}/ai/{ENVS['APP_VERSION']}/tasks/{name}"


def signature(body: bytes, name: str, key: str = KEY) -> str:
    now = int(time.time())
    digest = base64.urlsafe_b64encode(hashlib.sha256(body).digest()).decode().rstrip("=")
    claims = {"iss": "Upstash", "sub": url(name), "iat": now, "nbf": now, "exp": now + 300, "jti": "j", "body": digest}
    return jwt.encode(claims, key, algorithm="HS256")


def post(client, name, payload, *, retried=None, sign=True, key=KEY):
    body = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
    headers = {"Content-Type": "application/json"}
    if sign:
        headers["Upstash-Signature"] = signature(body, name, key)
    if retried is not None:
        headers["Upstash-Retried"] = str(retried)
    return client.post(f"/ai/{ENVS['APP_VERSION']}/tasks/{name}", content=body, headers=headers)


def test_a_signed_request_runs_the_task_with_its_arguments(client):
    response = post(client, "test.router.echo", {"args": [1, "two"], "kwargs": {"k": 3}})

    assert response.status_code == 200
    assert response.json() == {"status": "done", "task": "test.router.echo"}
    assert RUNS == [(0, [1, "two"], {"k": 3})]


def test_the_attempt_number_comes_from_the_retried_header(client):
    post(client, "test.router.echo", {"args": [], "kwargs": {}}, retried=2)
    post(client, "test.router.echo", {"args": [], "kwargs": {}}, retried="garbage")

    assert [run[0] for run in RUNS] == [2, 0]


def test_a_request_without_a_signature_is_refused_and_nothing_runs(client):
    response = post(client, "test.router.echo", {"args": [], "kwargs": {}}, sign=False)

    assert response.status_code == 401
    assert RUNS == []


def test_a_signature_from_another_key_is_refused(client):
    response = post(client, "test.router.echo", {"args": [], "kwargs": {}}, key="stolen-key")

    assert response.status_code == 401
    assert RUNS == []


def test_a_signature_made_for_another_task_cannot_run_this_one(client):
    body = json.dumps({"args": [], "kwargs": {}}).encode()
    headers = {"Upstash-Signature": signature(body, "test.router.fail")}

    response = client.post(f"/ai/{ENVS['APP_VERSION']}/tasks/test.router.echo", content=body, headers=headers)

    assert response.status_code == 401
    assert RUNS == []


def test_the_endpoint_is_closed_until_a_public_url_is_configured(client, monkeypatch):
    monkeypatch.setitem(ENVS, "AI_API_PUBLIC_URL", "")

    response = post(client, "test.router.echo", {"args": [], "kwargs": {}})

    assert response.status_code == 503
    assert RUNS == []


def test_an_endpoint_without_signing_keys_refuses_every_request(client, monkeypatch):
    monkeypatch.setitem(ENVS, "QSTASH_CURRENT_SIGNING_KEY", "")
    monkeypatch.setitem(ENVS, "QSTASH_NEXT_SIGNING_KEY", "")

    assert post(client, "test.router.echo", {"args": [], "kwargs": {}}).status_code == 401


def assert_non_retryable(response):
    assert response.status_code == 489
    assert response.headers["Upstash-NonRetryable-Error"] == "true"


def test_an_unknown_task_is_not_retried(client):
    with patch("v1.tasks.router.verify_qstash_signature", return_value=True):
        assert_non_retryable(post(client, "test.router.missing", {"args": [], "kwargs": {}}))


def test_a_body_that_is_not_an_envelope_is_not_retried(client):
    with patch("v1.tasks.router.verify_qstash_signature", return_value=True):
        assert_non_retryable(post(client, "test.router.echo", b"not json"))
        assert_non_retryable(post(client, "test.router.echo", b'["list"]'))
        assert_non_retryable(post(client, "test.router.echo", {"args": "x", "kwargs": {}}))
        assert_non_retryable(post(client, "test.router.echo", {"args": [], "kwargs": []}))
    assert RUNS == []


def test_a_rejected_task_is_not_retried(client):
    response = post(client, "test.router.reject", {"args": [], "kwargs": {}})

    assert_non_retryable(response)
    assert response.json()["reason"] == "payload is unsafe"


def test_a_failing_task_answers_with_a_server_error_so_qstash_retries_it(client):
    response = post(client, "test.router.fail", {"args": [], "kwargs": {}})

    assert response.status_code == 500
    assert "Upstash-NonRetryable-Error" not in response.headers
    assert "model down" not in response.text


def test_a_delivery_signature_can_only_be_used_once(client):
    fake = FakeRedis()
    redis_client.configure_redis_client(fake)
    body = json.dumps({"args": [], "kwargs": {}}).encode()
    headers = {"Content-Type": "application/json", "Upstash-Signature": signature(body, "test.router.echo")}
    path = f"/ai/{ENVS['APP_VERSION']}/tasks/test.router.echo"

    first = client.post(path, content=body, headers=headers)
    second = client.post(path, content=body, headers=headers)

    assert first.status_code == 200
    assert second.status_code == 401
    assert len(RUNS) == 1
    assert next(iter(fake.keys)).startswith("tasks:replay:")


def test_genuine_deliveries_keep_working_when_the_replay_cache_is_down(client):
    redis_client.configure_redis_client(FakeRedis(fail=True))

    assert post(client, "test.router.echo", {"args": [], "kwargs": {}}).status_code == 200
