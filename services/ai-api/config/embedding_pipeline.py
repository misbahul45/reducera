import os
import re
import json
import hashlib
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional
import numpy as np

from llama_index.core import Document
from llama_index.core.node_parser import SemanticSplitterNodeParser

from errors.types import RetrievalError
from config.providers import build_chat_model, build_embedding_model
from config.retrieval_governance import Governance, GovernanceError, RetrievalScope, build_vector_filter
from config.vector_store import ApiVectorStore, VectorItem
from llama_index.core.node_parser import SentenceSplitter

logger = logging.getLogger("embedding_pipeline")
logger.setLevel(logging.INFO)

RETRIEVAL_K = 20
MIN_CONCEPT_RESULTS = 3
GOVERNANCE_KEYS = frozenset({
    "schema_version", "doc_kind", "domain_id", "status", "access_scope", "owner_id", "tenant_id",
    "concept_ids", "chunk_id", "resource_id", "lesson_id", "topic_id", "sub_topic_id", "step_id",
})


def structural_split(text: str) -> list[str]:
    return [chunk.strip() for chunk in text.split('\n\n') if chunk.strip()]

def adaptive_chunks(text: str) -> list[str]:
    return SentenceSplitter(chunk_size=512, chunk_overlap=20).split_text(text)


vector_store = ApiVectorStore("knowledge")

embed_model = build_embedding_model()
llm_model = build_chat_model("flash")
llm_thinking_model = build_chat_model("thinking")


class SmartChunker:
    def __init__(self, embed_model=None):
        self.semantic_splitter = SemanticSplitterNodeParser.from_defaults(
            buffer_size=2,
            breakpoint_percentile_threshold=90,
            embed_model=embed_model
        )

    def chunk(self, text: str) -> list[str]:
        structural_chunks = structural_split(text)
        final_chunks = []

        for chunk in structural_chunks:
            semantic_chunks = self.semantic_split(chunk)

            if not semantic_chunks or len(semantic_chunks) < 2:
                semantic_chunks = adaptive_chunks(chunk)

            final_chunks.extend(semantic_chunks)

        return final_chunks

    def semantic_split(self, text: str) -> list[str]:
        nodes = self.semantic_splitter.get_nodes_from_documents([Document(text=text)])
        return [n.text for n in nodes if len(n.text.strip()) > 30]


class EmbeddingPipeline:
    def __init__(
        self,
        enable_thinking: bool = True,
        enable_retrieval: bool = True,
        enable_translation: bool = False,
    ):
        self.enable_thinking = enable_thinking
        self.enable_retrieval = enable_retrieval
        self.enable_translation = enable_translation

        self.embed_model = embed_model
        self.llm = llm_model
        self.llm_thinking = llm_thinking_model
        self.vector_store = vector_store
        self.smart_chunker = SmartChunker(embed_model=self.embed_model)

    @staticmethod
    def _get_md5_hash(text: str) -> str:
        return hashlib.md5(text.encode()).hexdigest()

    def clean_text(self, text: str) -> str:
        return re.sub(r'\s+', ' ', text).strip()


    def translate(self, text: str) -> str:
        if not self.enable_translation:
            return text

        prompt = f"Translate to English:\n{text}"
        response = self.llm.invoke([{"role": "user", "content": prompt}])
        return response.content.strip()


    def llm_prompt(self, prompt: str) -> str:
        """
        Mode thinking hanya menambah kualitas reasoning internal,
        tanpa menampilkan chain-of-thought.
        """

        if self.enable_thinking:
            system_prompt = (
                "Gunakan penalaran mendalam secara internal tanpa menampilkan proses berpikir. "
                "Berikan jawaban akhir yang terstruktur, akurat, dan ringkas."
            )
        else:
            system_prompt = (
                "Jawab langsung, ringkas, dan tanpa penjelasan panjang."
            )

        model = self.llm_thinking if self.enable_thinking else self.llm
        response = model.invoke([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt}
        ])

        return response.content.strip()

    def upsert_document(self, content: str, source_id: str, metadata=None, *, governance: Governance):
        if not isinstance(governance, Governance):
            raise GovernanceError("a document cannot be written without governance metadata")
        free_metadata = {k: v for k, v in (metadata or {}).items() if k not in GOVERNANCE_KEYS}
        cleaned = self.clean_text(content)

        if self.enable_translation:
            cleaned = self.translate(cleaned)

        chunks = self.smart_chunker.chunk(cleaned)
        metadatas = [
            {
                "source": source_id,
                "chunk_index": i,
                **free_metadata,
                **governance.payload(source_id, i),
            }
            for i in range(len(chunks))
        ]

        if chunks:
            embeddings = self.embed_model.get_text_embedding_batch(chunks)
            items = [
                VectorItem(chunk_id=meta["chunk_id"], text=chunk, embedding=embedding, metadata=meta)
                for chunk, embedding, meta in zip(chunks, embeddings, metadatas)
            ]
            self.vector_store.upsert(items)

        self.vector_store.prune(source_id, [meta["chunk_id"] for meta in metadatas])

        logger.info(f"[UPSERT] Inserted {len(chunks)} chunks for {source_id}")
        return len(chunks)

    def retrieve(self, query: str, *, scope: RetrievalScope, top_k: int = RETRIEVAL_K):
        if not isinstance(scope, RetrievalScope):
            raise GovernanceError("a retrieval cannot run without a scope")

        if not self.enable_retrieval:
            return []

        if self.enable_translation:
            query = self.translate(query)

        embedding = self._embed_query(query, scope)

        if scope.concept_ids:
            results = self._search(embedding, scope, top_k)
            if len(results) < MIN_CONCEPT_RESULTS:
                seen = {self._chunk_key(item) for item in results}
                wider = [
                    item for item in self._search(embedding, scope.without_concepts(), top_k)
                    if self._chunk_key(item) not in seen
                ]
                results = (results + wider)[:top_k]
        else:
            results = self._search(embedding, scope, top_k)

        logger.info(
            "[RETRIEVE] actor=%s domain=%s concepts=%d returned=%d chunks=%s",
            scope.actor_id,
            scope.domain_id,
            len(scope.concept_ids),
            len(results),
            [item["metadata"].get("chunk_id") for item in results],
        )
        return results

    @staticmethod
    def _retrieval_failure(scope: RetrievalScope, exc: Exception) -> RetrievalError:
        logger.error("[RETRIEVE] search failed for actor=%s: %s", scope.actor_id, exc)
        return RetrievalError("retrieval failed", details={"reason": type(exc).__name__})

    def _embed_query(self, query: str, scope: RetrievalScope):
        try:
            return self.embed_model.get_query_embedding(query)
        except Exception as exc:
            raise self._retrieval_failure(scope, exc) from exc

    def _search(self, embedding, scope: RetrievalScope, top_k: int):
        try:
            found = self.vector_store.search(embedding, top_k, build_vector_filter(scope))
        except Exception as exc:
            raise self._retrieval_failure(scope, exc) from exc
        return [
            {
                "score": item["score"],
                "text": item["text"],
                "metadata": item["metadata"],
            }
            for item in found
        ]

    @staticmethod
    def _chunk_key(item: dict):
        metadata = item["metadata"]
        return metadata.get("chunk_id") or (metadata.get("source"), metadata.get("chunk_index"))


PIPELINE_INSTANCE = EmbeddingPipeline()

def get_embedding_pipeline() -> EmbeddingPipeline:
    return PIPELINE_INSTANCE
