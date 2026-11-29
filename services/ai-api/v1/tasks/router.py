from __future__ import annotations

import hashlib
import importlib
import json
import logging

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from config.redis_client import get_redis_client
from config.task_queue import (
    TASKS,
    TaskContext,
    TaskQueueError,
    TaskRejected,
    task_url,
    verify_qstash_signature,
)

TASK_MODULES = (
    "v1.resources.workers",
    "v1.users_steps.workers",
    "v1.learning.workers",
)

for module_name in TASK_MODULES:
    importlib.import_module(module_name)

logger = logging.getLogger(__name__)

REPLAY_KEY_PREFIX = "tasks:replay:"
REPLAY_WINDOW_SECONDS = 360

router = APIRouter(prefix="/tasks", include_in_schema=False)


def _is_replay(signature: str) -> bool:
    client = get_redis_client()
    if client is None:
        return False
    key = REPLAY_KEY_PREFIX + hashlib.sha256(signature.encode("utf-8")).hexdigest()
    try:
        return not client.set(key, "1", nx=True, ex=REPLAY_WINDOW_SECONDS)
    except Exception as exc:
        logger.warning("[TASK] replay cache unavailable (%s); allowing delivery", exc)
        return False


def _non_retryable(reason: str) -> JSONResponse:
    return JSONResponse(
        status_code=489,
        content={"status": "rejected", "reason": reason},
        headers={"Upstash-NonRetryable-Error": "true"},
    )


def _retried(request: Request) -> int:
    try:
        return max(0, int(request.headers.get("upstash-retried", "0")))
    except ValueError:
        return 0


@router.post("/{name}")
async def run_task(name: str, request: Request):
    body = await request.body()

    try:
        expected_url = task_url(name)
    except TaskQueueError as exc:
        raise HTTPException(status_code=503, detail="task endpoint is not configured") from exc

    signature = request.headers.get("upstash-signature")
    if not verify_qstash_signature(body, signature, expected_url):
        raise HTTPException(status_code=401, detail="invalid task signature")
    if _is_replay(signature or ""):
        raise HTTPException(status_code=401, detail="task delivery was already used")

    target = TASKS.get(name)
    if target is None:
        return _non_retryable(f"unknown task {name}")

    try:
        envelope = json.loads(body)
        args = envelope.get("args", [])
        kwargs = envelope.get("kwargs", {})
    except (ValueError, AttributeError):
        return _non_retryable("body is not a task envelope")
    if not isinstance(args, list) or not isinstance(kwargs, dict):
        return _non_retryable("args must be a list and kwargs an object")

    context = TaskContext(retried=_retried(request), max_retries=target.max_retries)
    try:
        await run_in_threadpool(target.execute, args, kwargs, context)
    except TaskRejected as exc:
        logger.error("[TASK] %s rejected: %s", name, exc)
        return _non_retryable(str(exc))
    except Exception as exc:
        logger.exception("[TASK] %s failed on attempt %d: %s", name, context.retried + 1, exc)
        raise HTTPException(status_code=500, detail="task failed") from exc

    return {"status": "done", "task": name}
