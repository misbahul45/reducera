import logging
import time
from typing import List

import numpy as np
import requests
from llama_index.core.base.embeddings.base import BaseEmbedding

from config import llm_registry
from config.envs import ENVS

logger = logging.getLogger("providers")

RETRY_STATUSES = frozenset({429, 500, 502, 503, 504})
MAX_ATTEMPTS = 3
BACKOFF_SECONDS = 2.0
REQUEST_TIMEOUT_SECONDS = 60
LLM_TIMEOUT_SECONDS = llm_registry.LLM_TIMEOUT_SECONDS
LLM_MAX_RETRIES = llm_registry.LLM_MAX_RETRIES
EMBED_BATCH_SIZE = 32
MISTRAL_EMBED_BATCH_SIZE = 16


def resolve_embedding_endpoint(url_template: str, model: str) -> str:
    return url_template.replace("{model}", model)


class HuggingFaceEmbedding(BaseEmbedding):
    endpoint: str
    token: str
    dimensions: int

    @classmethod
    def class_name(cls) -> str:
        return "HuggingFaceEmbedding"

    def _request(self, texts: List[str]) -> np.ndarray:
        if not self.token:
            raise RuntimeError("HF_TOKEN is not set")

        last_error: Exception | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                response = requests.post(
                    self.endpoint,
                    headers={"Authorization": f"Bearer {self.token}"},
                    json={"inputs": texts},
                    timeout=REQUEST_TIMEOUT_SECONDS,
                )
            except requests.RequestException as exc:
                last_error = exc
            else:
                if response.status_code in RETRY_STATUSES:
                    last_error = RuntimeError(
                        f"HF embedding endpoint returned {response.status_code}"
                    )
                elif response.status_code >= 400:
                    raise RuntimeError(
                        f"HF embedding request failed with {response.status_code}"
                    )
                else:
                    return self._to_matrix(response.json(), len(texts))

            if attempt < MAX_ATTEMPTS:
                time.sleep(BACKOFF_SECONDS * attempt)

        raise RuntimeError(
            f"HF embedding request failed after {MAX_ATTEMPTS} attempts"
        ) from last_error

    def _to_matrix(self, payload, expected_rows: int) -> np.ndarray:
        if isinstance(payload, dict):
            raise RuntimeError("HF embedding endpoint returned an error payload")

        matrix = np.asarray(payload, dtype=float)
        if matrix.ndim == 1:
            matrix = matrix.reshape(1, -1)
        if matrix.ndim == 3:
            matrix = matrix.mean(axis=1)
        if matrix.ndim != 2 or matrix.shape[0] != expected_rows:
            raise RuntimeError(f"unexpected embedding shape {matrix.shape}")
        if matrix.shape[1] != self.dimensions:
            raise RuntimeError(
                f"embedding dimension {matrix.shape[1]} does not match "
                f"EMBEDDING_DIM={self.dimensions}"
            )
        return matrix

    def _get_query_embedding(self, query: str) -> List[float]:
        return self._request([query])[0].tolist()

    def _get_text_embedding(self, text: str) -> List[float]:
        return self._request([text])[0].tolist()

    def _get_text_embeddings(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        return [row.tolist() for row in self._request(texts)]

    async def _aget_query_embedding(self, query: str) -> List[float]:
        return self._get_query_embedding(query)

    async def _aget_text_embedding(self, text: str) -> List[float]:
        return self._get_text_embedding(text)


class MistralEmbedding(BaseEmbedding):
    endpoint: str
    api_key: str
    dimensions: int

    @classmethod
    def class_name(cls) -> str:
        return "MistralEmbedding"

    def _request(self, texts: List[str]) -> np.ndarray:
        if not self.api_key:
            raise RuntimeError("MISTRAL_API_KEY is not set")

        last_error: Exception | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                response = requests.post(
                    self.endpoint,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json={"model": self.model_name, "input": texts},
                    timeout=REQUEST_TIMEOUT_SECONDS,
                )
            except requests.RequestException as exc:
                last_error = exc
            else:
                if response.status_code in RETRY_STATUSES:
                    last_error = RuntimeError(
                        f"Mistral embedding endpoint returned {response.status_code}"
                    )
                elif response.status_code >= 400:
                    raise RuntimeError(
                        f"Mistral embedding request failed with {response.status_code}"
                    )
                else:
                    return self._to_matrix(response.json(), len(texts))

            if attempt < MAX_ATTEMPTS:
                time.sleep(BACKOFF_SECONDS * attempt)

        raise RuntimeError(
            f"Mistral embedding request failed after {MAX_ATTEMPTS} attempts"
        ) from last_error

    def _to_matrix(self, payload, expected_rows: int) -> np.ndarray:
        rows = payload.get("data") if isinstance(payload, dict) else None
        if not isinstance(rows, list) or len(rows) != expected_rows:
            raise RuntimeError("Mistral embedding endpoint returned an unexpected payload")

        ordered = sorted(rows, key=lambda row: row.get("index", 0))
        matrix = np.asarray([row["embedding"] for row in ordered], dtype=float)
        if matrix.ndim != 2 or matrix.shape[0] != expected_rows:
            raise RuntimeError(f"unexpected embedding shape {matrix.shape}")
        if matrix.shape[1] != self.dimensions:
            raise RuntimeError(
                f"embedding dimension {matrix.shape[1]} does not match "
                f"EMBEDDING_DIM={self.dimensions}"
            )
        return matrix

    def _get_query_embedding(self, query: str) -> List[float]:
        return self._request([query])[0].tolist()

    def _get_text_embedding(self, text: str) -> List[float]:
        return self._request([text])[0].tolist()

    def _get_text_embeddings(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        return [row.tolist() for row in self._request(texts)]

    async def _aget_query_embedding(self, query: str) -> List[float]:
        return self._get_query_embedding(query)

    async def _aget_text_embedding(self, text: str) -> List[float]:
        return self._get_text_embedding(text)


MISTRAL_HOST = "api.mistral.ai"


def mistral_api_key() -> str:
    if ENVS["MISTRAL_API_KEY"]:
        return ENVS["MISTRAL_API_KEY"]
    if MISTRAL_HOST in ENVS["OPENAI_BASE_URL"]:
        return ENVS["OPENAI_API_KEY"]
    return ""


def build_embedding_model() -> BaseEmbedding:
    provider = ENVS["EMBEDDING_PROVIDER"]
    if provider == "mistral":
        return MistralEmbedding(
            model_name=ENVS["MISTRAL_EMBEDDING_MODEL"],
            endpoint=ENVS["MISTRAL_BASE_URL"].rstrip("/") + "/embeddings",
            api_key=mistral_api_key(),
            dimensions=ENVS["EMBEDDING_DIM"],
            embed_batch_size=MISTRAL_EMBED_BATCH_SIZE,
        )
    if provider == "huggingface":
        model = ENVS["HF_EMBEDDING_MODEL"]
        return HuggingFaceEmbedding(
            model_name=model,
            endpoint=resolve_embedding_endpoint(ENVS["HF_EMBEDDING_URL"], model),
            token=ENVS["HF_TOKEN"],
            dimensions=ENVS["EMBEDDING_DIM"],
            embed_batch_size=EMBED_BATCH_SIZE,
        )
    raise ValueError(
        f"unsupported EMBEDDING_PROVIDER '{provider}'; use 'mistral' or 'huggingface'"
    )


def build_chat_model(mode: str = "flash", route: str | None = None):
    return llm_registry.build_chat_model(mode, route)
