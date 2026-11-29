from __future__ import annotations

import logging
import re
import time
from typing import Any, Callable, Iterable

from config.agent_session import AgentSession
from v1.learning.reply import MessageWriter
from v1.learning.reply_actions import ACTIONS_TAG, UNCLOSED_TAG
from v1.learning.sources import Source, apply_citations
from v1.learning.stages import STAGE_WRITING

logger = logging.getLogger(__name__)

STREAM_INTERVAL_SECONDS = 0.4

PARTIAL_TAG = re.compile(r"<(?:a(?:c(?:t(?:i(?:o(?:n(?:s)?)?)?)?)?)?)?\Z", re.I)
PARTIAL_MARKER = re.compile(r"\[[\d\s,]*\Z")


def streamable(text: str) -> str:
    visible = UNCLOSED_TAG.sub("", ACTIONS_TAG.sub("", text or ""))
    visible = PARTIAL_TAG.sub("", visible)
    visible = PARTIAL_MARKER.sub("", visible)
    return visible.rstrip()


class ReplyStreamer:
    def __init__(
        self,
        message_id: str,
        session: AgentSession,
        sources: Iterable[Source],
        write: MessageWriter,
        restart: dict[str, Any],
        clock: Callable[[], float] = time.monotonic,
        interval: float = STREAM_INTERVAL_SECONDS,
    ) -> None:
        self._message_id = message_id
        self._session = session
        self._sources = list(sources)
        self._write = write
        self._restart = restart
        self._clock = clock
        self._interval = interval
        self._sent_text = ""
        self._sent_at: float | None = None

    def __call__(self, text: str) -> None:
        if not text:
            self._rewind()
            return
        visible = streamable(text)
        if not visible or visible == self._sent_text:
            return
        now = self._clock()
        if self._sent_at is not None and now - self._sent_at < self._interval:
            return
        cleaned, citations = apply_citations(visible, self._sources)
        cleaned = cleaned.strip()
        if not cleaned:
            return
        self._sent_at = now
        self._sent_text = visible
        self._send({"text": cleaned, "stage": STAGE_WRITING, "status": "PROCESSING", "citations": citations})

    def _rewind(self) -> None:
        if self._sent_at is None:
            return
        self._sent_at = None
        self._sent_text = ""
        self._send(self._restart)

    def _send(self, body: dict[str, Any]) -> None:
        try:
            self._write(self._message_id, self._session, body)
            return
        except Exception:
            logger.warning("[STREAM] a partial reply was refused", exc_info=True)
        if "citations" not in body:
            return
        plain = {key: value for key, value in body.items() if key != "citations"}
        plain["text"] = apply_citations(plain["text"], [])[0].strip()
        try:
            self._write(self._message_id, self._session, plain)
        except Exception:
            logger.warning("[STREAM] a partial reply without citations was refused", exc_info=True)


__all__ = ["PARTIAL_MARKER", "PARTIAL_TAG", "STREAM_INTERVAL_SECONDS", "ReplyStreamer", "streamable"]
