from __future__ import annotations

import logging
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any, Callable

from config.envs import ENVS

DEFAULT_QUEUE = "default"
CHAT_QUEUE = "chat"
DEFAULT_RETRIES = 3
INLINE_WORKERS = 4
INLINE_BACKOFF_SECONDS = 2.0
SIGNATURE_CLOCK_TOLERANCE_SECONDS = 5

logger = logging.getLogger("task_queue")


class TaskRejected(Exception):
    pass


class TaskQueueError(RuntimeError):
    pass


@dataclass(frozen=True)
class TaskContext:
    retried: int
    max_retries: int

    @property
    def last_attempt(self) -> bool:
        return self.retried >= self.max_retries


@dataclass(frozen=True)
class TaskHandle:
    id: str


class Task:
    def __init__(self, func: Callable[..., Any], *, name: str, queue: str, max_retries: int, wants_context: bool):
        self.func = func
        self.name = name
        self.queue = queue
        self.max_retries = max_retries
        self.wants_context = wants_context
        self.__doc__ = func.__doc__
        self.__name__ = func.__name__

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        return self.func(*args, **kwargs)

    def run(self, *args: Any, **kwargs: Any) -> Any:
        return self.func(*args, **kwargs)

    def execute(self, args: list[Any], kwargs: dict[str, Any], context: TaskContext) -> Any:
        if self.wants_context:
            return self.func(context, *args, **kwargs)
        return self.func(*args, **kwargs)

    def delay(self, *args: Any, **kwargs: Any) -> TaskHandle:
        return get_backend().publish(self, list(args), dict(kwargs))


TASKS: dict[str, Task] = {}


def task(*, name: str, queue: str = DEFAULT_QUEUE, retries: int = DEFAULT_RETRIES, context: bool = False):
    def register(func: Callable[..., Any]) -> Task:
        instance = Task(func, name=name, queue=queue, max_retries=retries, wants_context=context)
        TASKS[name] = instance
        return instance

    return register


def task_url(name: str) -> str:
    base = ENVS["AI_API_PUBLIC_URL"].rstrip("/")
    if not base:
        raise TaskQueueError("AI_API_PUBLIC_URL is not configured")
    return f"{base}/ai/{ENVS['APP_VERSION']}/tasks/{name}"


class InlineBackend:
    def __init__(self, workers: int = INLINE_WORKERS, backoff_seconds: float = INLINE_BACKOFF_SECONDS):
        self.pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="task")
        self.backoff_seconds = backoff_seconds

    def publish(self, target: Task, args: list[Any], kwargs: dict[str, Any]) -> TaskHandle:
        handle = TaskHandle(str(uuid.uuid4()))
        self.pool.submit(self._run, target, args, kwargs, handle.id)
        return handle

    def _run(self, target: Task, args: list[Any], kwargs: dict[str, Any], message_id: str) -> None:
        for retried in range(target.max_retries + 1):
            try:
                target.execute(args, kwargs, TaskContext(retried=retried, max_retries=target.max_retries))
                return
            except TaskRejected as exc:
                logger.error("[TASK][%s] %s rejected: %s", message_id, target.name, exc)
                return
            except Exception as exc:
                logger.exception("[TASK][%s] %s attempt %d failed: %s", message_id, target.name, retried + 1, exc)
                if retried < target.max_retries:
                    time.sleep(self.backoff_seconds * (2**retried))


class QStashBackend:
    def __init__(self, client: Any | None = None):
        self._client = client
        self._queues_ready: set[str] = set()
        self._lock = threading.Lock()

    @property
    def client(self) -> Any:
        if self._client is None:
            from qstash import QStash

            token = ENVS["QSTASH_TOKEN"]
            if not token:
                raise TaskQueueError("QSTASH_TOKEN is not configured")
            options: dict[str, Any] = {}
            if ENVS["QSTASH_URL"]:
                options["base_url"] = ENVS["QSTASH_URL"]
            self._client = QStash(token, **options)
        return self._client

    def publish(self, target: Task, args: list[Any], kwargs: dict[str, Any]) -> TaskHandle:
        url = task_url(target.name)
        body = {"args": args, "kwargs": kwargs}
        if target.queue == CHAT_QUEUE:
            self._ensure_queue(CHAT_QUEUE, ENVS["QSTASH_CHAT_PARALLELISM"])
            result = self.client.message.enqueue_json(
                queue=CHAT_QUEUE, url=url, body=body, retries=target.max_retries
            )
        else:
            result = self.client.message.publish_json(url=url, body=body, retries=target.max_retries)
        return TaskHandle(result.message_id)

    def _ensure_queue(self, name: str, parallelism: int) -> None:
        with self._lock:
            if name in self._queues_ready:
                return
            self.client.queue.upsert(name, parallelism=parallelism)
            self._queues_ready.add(name)


def verify_qstash_signature(body: bytes, signature: str | None, url: str) -> bool:
    current = ENVS["QSTASH_CURRENT_SIGNING_KEY"]
    following = ENVS["QSTASH_NEXT_SIGNING_KEY"]
    if not signature or not current or not following:
        return False

    from qstash import Receiver
    from qstash.errors import SignatureError

    receiver = Receiver(current_signing_key=current, next_signing_key=following)
    try:
        receiver.verify(
            body=body.decode("utf-8"),
            signature=signature,
            url=url,
            clock_tolerance=SIGNATURE_CLOCK_TOLERANCE_SECONDS,
        )
    except SignatureError:
        return False
    return True


_backend: InlineBackend | QStashBackend | None = None
_backend_lock = threading.Lock()


def get_backend() -> InlineBackend | QStashBackend:
    global _backend
    with _backend_lock:
        if _backend is None:
            kind = ENVS["TASK_BACKEND"]
            if kind == "qstash":
                _backend = QStashBackend()
            elif kind == "inline":
                _backend = InlineBackend()
            else:
                raise TaskQueueError(f"unsupported TASK_BACKEND '{kind}'; use 'qstash' or 'inline'")
        return _backend


def reset_backend(backend: InlineBackend | QStashBackend | None = None) -> None:
    global _backend
    with _backend_lock:
        _backend = backend


__all__ = [
    "CHAT_QUEUE",
    "DEFAULT_QUEUE",
    "TASKS",
    "InlineBackend",
    "QStashBackend",
    "Task",
    "TaskContext",
    "TaskHandle",
    "TaskQueueError",
    "TaskRejected",
    "get_backend",
    "reset_backend",
    "task",
    "task_url",
    "verify_qstash_signature",
]
