import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { InternalOnly } from '@/common/authz/internal-service.guard';
import { ZodPipe } from '@/common/pipes/zod.pipe';
import { VectorsService } from '../vectors/vectors.service';
import { VECTOR_COLLECTIONS, VECTOR_DIMENSIONS, VectorFilterSchema } from '../vectors/vector-filter';

const CollectionSchema = z.enum(VECTOR_COLLECTIONS);
const EmbeddingSchema = z.array(z.number().finite()).length(VECTOR_DIMENSIONS);

const UpsertSchema = z
  .object({
    collection: CollectionSchema,
    items: z
      .array(
        z
          .object({
            chunk_id: z.string().min(1).max(300),
            text: z.string().min(1).max(40000),
            embedding: EmbeddingSchema,
            metadata: z.record(z.string(), z.unknown()),
          })
          .strict(),
      )
      .min(1)
      .max(32),
  })
  .strict();

const SearchSchema = z
  .object({
    collection: CollectionSchema,
    embedding: EmbeddingSchema,
    top_k: z.number().int().min(1).max(50),
    filter: VectorFilterSchema.optional(),
  })
  .strict();

const PruneSchema = z
  .object({
    collection: CollectionSchema,
    source: z.string().min(1).max(300),
    keep_chunk_ids: z.array(z.string().min(1).max(300)).max(2000),
  })
  .strict();

@Controller('internal/vectors')
@InternalOnly()
export class InternalVectorsController {
  constructor(private readonly vectors: VectorsService) {}

  @Post('upsert')
  @HttpCode(200)
  async upsert(@Body(new ZodPipe(UpsertSchema)) body: z.infer<typeof UpsertSchema>) {
    const upserted = await this.vectors.upsert(
      body.collection,
      body.items.map((item) => ({
        chunkId: item.chunk_id,
        text: item.text,
        embedding: item.embedding,
        metadata: item.metadata,
      })),
    );
    return { upserted };
  }

  @Post('search')
  @HttpCode(200)
  async search(@Body(new ZodPipe(SearchSchema)) body: z.infer<typeof SearchSchema>) {
    const found = await this.vectors.search(body.collection, body.embedding, body.top_k, body.filter);
    return {
      matches: found.map((match) => ({
        chunk_id: match.chunkId,
        score: match.score,
        text: match.text,
        metadata: match.metadata,
      })),
    };
  }

  @Post('prune')
  @HttpCode(200)
  async prune(@Body(new ZodPipe(PruneSchema)) body: z.infer<typeof PruneSchema>) {
    const pruned = await this.vectors.prune(body.collection, body.source, body.keep_chunk_ids);
    return { pruned };
  }
}
