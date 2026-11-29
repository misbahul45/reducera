import logging
import re
import uuid
from datetime import datetime
from typing import Optional

from config.vector_store import ApiVectorStore, VectorItem

logger = logging.getLogger("memory_manager")
logger.setLevel(logging.INFO)

MEMORY_QUERY = "memory_query"

memory_vector_store = ApiVectorStore("memory")


class MemoryManager:
    def __init__(self, embed_model):
        self.embed_model = embed_model
        self.vector_store = memory_vector_store

    def upsert(
        self,
        user_id: str,
        text: str,
        memory_type: str = "general",
        metadata: Optional[dict] = None,
    ):
        cleaned = re.sub(r"\s+", " ", text).strip()
        payload = {
            **(metadata or {}),
            "userId": user_id,
            "memory_type": memory_type,
            "timestamp": datetime.utcnow().isoformat(),
        }

        item = VectorItem(
            chunk_id=f"memory:{user_id}:{uuid.uuid4()}",
            text=cleaned,
            embedding=self.embed_model.get_text_embedding(cleaned),
            metadata=payload,
        )
        self.vector_store.upsert([item])

        logger.info("[MEMORY UPSERT] inserted memory for user=%s", user_id)

    def retrieve(
        self,
        user_id: str,
        top_k: int = 10,
        memory_type: Optional[str] = None,
    ):
        conditions = [{"eq": ["userId", user_id]}]
        if memory_type:
            conditions.append({"eq": ["memory_type", memory_type]})

        try:
            embedding = self.embed_model.get_query_embedding(MEMORY_QUERY)
            found = self.vector_store.search(embedding, top_k, {"and": conditions})
        except Exception as error:
            logger.error("Error retrieving memory: %s", error)
            return []

        return [
            {
                "score": item["score"],
                "text": item["text"],
                "metadata": item["metadata"],
            }
            for item in found
        ]

    def retrieve_as_string(
        self,
        user_id: str,
        top_k: int = 10,
        memory_type: Optional[str] = None,
    ) -> str:
        items = self.retrieve(user_id, top_k, memory_type)
        if not items:
            return ""
        return "\n".join([x["text"] for x in items])
