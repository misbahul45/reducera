import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

export const VECTOR_DIMENSIONS = 1024;
export const VECTOR_COLLECTIONS = ['knowledge', 'memory'] as const;
export type VectorCollection = (typeof VECTOR_COLLECTIONS)[number];

const MAX_DEPTH = 4;
const MAX_NODES = 40;

const SCALAR_COLUMNS = {
  status: 'status',
  domain_id: 'domainId',
  access_scope: 'accessScope',
  owner_id: 'ownerId',
  tenant_id: 'tenantId',
  source_kind: 'sourceKind',
  userId: 'userId',
  memory_type: 'memoryType',
} as const;

const ARRAY_COLUMNS = { concept_ids: 'conceptIds' } as const;

export const FILTER_FIELDS = [...Object.keys(SCALAR_COLUMNS), ...Object.keys(ARRAY_COLUMNS)] as [
  string,
  ...string[],
];

export type VectorFilter =
  | { eq: [string, string] }
  | { any: [string, string[]] }
  | { and: VectorFilter[] }
  | { or: VectorFilter[] };

const FieldSchema = z.enum(FILTER_FIELDS);

export const VectorFilterSchema: z.ZodType<VectorFilter> = z.lazy(() =>
  z.union([
    z.object({ eq: z.tuple([FieldSchema, z.string().min(1)]) }).strict(),
    z.object({ any: z.tuple([FieldSchema, z.array(z.string().min(1)).max(64)]) }).strict(),
    z.object({ and: z.array(VectorFilterSchema).max(16) }).strict(),
    z.object({ or: z.array(VectorFilterSchema).max(16) }).strict(),
  ]),
);

export function toVectorLiteral(embedding: number[]): string {
  if (embedding.length !== VECTOR_DIMENSIONS || !embedding.every(Number.isFinite)) {
    throw new BadRequestException(`embedding must be ${VECTOR_DIMENSIONS} finite numbers`);
  }
  return `[${embedding.join(',')}]`;
}

function scalarColumn(field: string): Prisma.Sql | null {
  const column = (SCALAR_COLUMNS as Record<string, string>)[field];
  return column ? Prisma.raw(`"${column}"`) : null;
}

function arrayColumn(field: string): Prisma.Sql | null {
  const column = (ARRAY_COLUMNS as Record<string, string>)[field];
  return column ? Prisma.raw(`"${column}"`) : null;
}

function condition(filter: VectorFilter, depth: number, budget: { nodes: number }): Prisma.Sql {
  budget.nodes += 1;
  if (depth > MAX_DEPTH || budget.nodes > MAX_NODES) {
    throw new BadRequestException('filter is too complex');
  }

  if ('eq' in filter) {
    const [field, value] = filter.eq;
    const scalar = scalarColumn(field);
    if (scalar) return Prisma.sql`${scalar} = ${value}`;
    const array = arrayColumn(field);
    if (array) return Prisma.sql`${value} = ANY(${array})`;
    throw new BadRequestException(`unsupported filter field ${field}`);
  }

  if ('any' in filter) {
    const [field, values] = filter.any;
    if (values.length === 0) return Prisma.sql`FALSE`;
    const scalar = scalarColumn(field);
    if (scalar) return Prisma.sql`${scalar} = ANY(${values}::text[])`;
    const array = arrayColumn(field);
    if (array) return Prisma.sql`${array} && ${values}::text[]`;
    throw new BadRequestException(`unsupported filter field ${field}`);
  }

  if ('and' in filter) {
    if (filter.and.length === 0) return Prisma.sql`TRUE`;
    const parts = filter.and.map((child) => condition(child, depth + 1, budget));
    return Prisma.sql`(${Prisma.join(parts, ' AND ')})`;
  }

  if (filter.or.length === 0) return Prisma.sql`FALSE`;
  const parts = filter.or.map((child) => condition(child, depth + 1, budget));
  return Prisma.sql`(${Prisma.join(parts, ' OR ')})`;
}

export function buildFilterSql(filter: VectorFilter | undefined): Prisma.Sql {
  if (!filter) return Prisma.sql`TRUE`;
  return condition(filter, 0, { nodes: 0 });
}
