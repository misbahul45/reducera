import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '@/common/config/prisma/prisma.service';
import {
  VectorCollection,
  VectorFilter,
  buildFilterSql,
  toVectorLiteral,
} from './vector-filter';

export interface VectorItem {
  chunkId: string;
  text: string;
  embedding: number[];
  metadata: Record<string, unknown>;
}

export interface VectorMatch {
  chunkId: string;
  score: number;
  text: string;
  metadata: Record<string, unknown>;
}

interface MatchRow {
  chunkId: string;
  content: string;
  metadata: Record<string, unknown>;
  score: number;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function texts(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0) : [];
}

@Injectable()
export class VectorsService {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(collection: VectorCollection, items: VectorItem[]): Promise<number> {
    if (items.length === 0) return 0;

    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        const meta = item.metadata;
        const conceptIds = texts(meta.concept_ids);
        const vector = toVectorLiteral(item.embedding);
        await tx.$executeRaw`
          INSERT INTO "VectorChunk" (
            "id", "collection", "chunkId", "source", "content", "status", "domainId",
            "accessScope", "ownerId", "tenantId", "conceptIds", "sourceKind", "userId",
            "memoryType", "metadata", "embedding", "updatedAt"
          ) VALUES (
            ${randomUUID()}, ${collection}, ${item.chunkId}, ${text(meta.source)}, ${item.text},
            ${text(meta.status)}, ${text(meta.domain_id)}, ${text(meta.access_scope)},
            ${text(meta.owner_id)}, ${text(meta.tenant_id)}, ${conceptIds}::text[],
            ${text(meta.source_kind)}, ${text(meta.userId)}, ${text(meta.memory_type)},
            ${JSON.stringify(meta)}::jsonb, ${vector}::vector, now()
          )
          ON CONFLICT ("collection", "chunkId") DO UPDATE SET
            "source" = EXCLUDED."source",
            "content" = EXCLUDED."content",
            "status" = EXCLUDED."status",
            "domainId" = EXCLUDED."domainId",
            "accessScope" = EXCLUDED."accessScope",
            "ownerId" = EXCLUDED."ownerId",
            "tenantId" = EXCLUDED."tenantId",
            "conceptIds" = EXCLUDED."conceptIds",
            "sourceKind" = EXCLUDED."sourceKind",
            "userId" = EXCLUDED."userId",
            "memoryType" = EXCLUDED."memoryType",
            "metadata" = EXCLUDED."metadata",
            "embedding" = EXCLUDED."embedding",
            "updatedAt" = now()
        `;
      }
    });

    return items.length;
  }

  async search(
    collection: VectorCollection,
    embedding: number[],
    topK: number,
    filter?: VectorFilter,
  ): Promise<VectorMatch[]> {
    const vector = toVectorLiteral(embedding);
    const condition = buildFilterSql(filter);

    const rows = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('hnsw.iterative_scan', 'relaxed_order', true)`;
      return tx.$queryRaw<MatchRow[]>(Prisma.sql`
        SELECT "chunkId", "content", "metadata",
               1 - ("embedding" <=> ${vector}::vector) AS "score"
        FROM "VectorChunk"
        WHERE "collection" = ${collection}
          AND "embedding" IS NOT NULL
          AND ${condition}
        ORDER BY "embedding" <=> ${vector}::vector
        LIMIT ${topK}
      `);
    });

    return rows.map((row) => ({
      chunkId: row.chunkId,
      score: Number(row.score),
      text: row.content,
      metadata: row.metadata,
    }));
  }

  async prune(collection: VectorCollection, source: string, keepChunkIds: string[]): Promise<number> {
    return this.prisma.$executeRaw`
      DELETE FROM "VectorChunk"
      WHERE "collection" = ${collection}
        AND "source" = ${source}
        AND NOT ("chunkId" = ANY(${keepChunkIds}::text[]))
    `;
  }
}
