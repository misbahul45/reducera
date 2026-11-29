from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any, Sequence

import requests

from config.envs import ENVS
from config.internal_client import unwrap_response
from config.service_auth import send_signed
from errors.types import CrossServiceError

UPSERT_BATCH_SIZE = 32
REQUEST_TIMEOUT_SECONDS = 30
MAX_ATTEMPTS = 3
BACKOFF_SECONDS = 1.0
RETRY_STATUSES = frozenset({429, 502, 503, 504})
COLLECTIONS = frozenset({"knowledge", "memory"})

logger = logging.getLogger("vector_store")


@dataclass(frozen=True)
class VectorItem:
    chunk_id: str
    text: str
    embedding: Sequence[float]
    metadata: dict[str, Any]

    def payload(self) -> dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "text": self.text,
            "embedding": [float(value) for value in self.embedding],
            "metadata": self.metadata,
        }


class ApiVectorStore:
    def __init__(self, collection: str):
        if collection not in COLLECTIONS:
            raise ValueError(f"unknown vector collection '{collection}'")
        self.collection = collection

    def upsert(self, items: Sequence[VectorItem]) -> int:
        stored = 0
        for start in range(0, len(items), UPSERT_BATCH_SIZE):
            batch = items[start : start + UPSERT_BATCH_SIZE]
            data = self._post(
                "/internal/vectors/upsert",
                {"collection": self.collection, "items": [item.payload() for item in batch]},
            )
            stored += int(data["upserted"])
        return stored

    def search(
        self,
        embedding: Sequence[float],
        top_k: int,
        filter: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        body: dict[str, Any] = {
            "collection": self.collection,
            "embedding": [float(value) for value in embedding],
            "top_k": top_k,
        }
        if filter is not None:
            body["filter"] = filter
        data = self._post("/internal/vectors/search", body)
        return [
            {
                "chunk_id": match["chunk_id"],
                "score": float(match["score"]),
                "text": match["text"],
                "metadata": match["metadata"],
            }
            for match in data["matches"]
        ]

    def prune(self, source: str, keep_chunk_ids: Sequence[str]) -> int:
        data = self._post(
            "/internal/vectors/prune",
            {"collection": self.collection, "source": source, "keep_chunk_ids": list(keep_chunk_ids)},
        )
        return int(data["pruned"])

    def _post(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        url = f"{ENVS['NEST_API']}{path}"
        last_error: Exception | None = None

        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                response = send_signed("POST", url, json_body=body, timeout=REQUEST_TIMEOUT_SECONDS)
            except RuntimeError as exc:
                raise CrossServiceError(
                    "internal service secret is not configured",
                    details={"url": url, "reason": "service_secret_missing", "error": str(exc)},
                ) from exc
            except requests.RequestException as exc:
                last_error = exc
            else:
                if response.status_code not in RETRY_STATUSES:
                    return unwrap_response(response, url)["data"]
                last_error = CrossServiceError(
                    "internal api unavailable",
                    details={"url": url, "status": response.status_code},
                )

            if attempt < MAX_ATTEMPTS:
                logger.warning("[VECTOR] %s attempt %d failed, retrying", path, attempt)
                time.sleep(BACKOFF_SECONDS * attempt)

        raise CrossServiceError(
            "failed to reach internal api",
            details={"url": url, "attempts": MAX_ATTEMPTS},
        ) from last_error


__all__ = ["ApiVectorStore", "VectorItem", "UPSERT_BATCH_SIZE"]
