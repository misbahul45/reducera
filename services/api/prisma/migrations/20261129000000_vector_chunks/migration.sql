CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "VectorChunk" (
    "id" TEXT NOT NULL,
    "collection" TEXT NOT NULL,
    "chunkId" TEXT NOT NULL,
    "source" TEXT,
    "content" TEXT NOT NULL,
    "status" TEXT,
    "domainId" TEXT,
    "accessScope" TEXT,
    "ownerId" TEXT,
    "tenantId" TEXT,
    "conceptIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sourceKind" TEXT,
    "userId" TEXT,
    "memoryType" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "embedding" vector(1024) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VectorChunk_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VectorChunk_collection_chunkId_key" ON "VectorChunk"("collection", "chunkId");

CREATE INDEX "VectorChunk_collection_status_domainId_accessScope_idx" ON "VectorChunk"("collection", "status", "domainId", "accessScope");

CREATE INDEX "VectorChunk_collection_userId_memoryType_idx" ON "VectorChunk"("collection", "userId", "memoryType");

CREATE INDEX "VectorChunk_collection_source_idx" ON "VectorChunk"("collection", "source");

CREATE INDEX "VectorChunk_conceptIds_idx" ON "VectorChunk" USING GIN ("conceptIds");

CREATE INDEX "VectorChunk_embedding_hnsw_idx" ON "VectorChunk" USING hnsw ("embedding" vector_cosine_ops) WHERE "embedding" IS NOT NULL;
