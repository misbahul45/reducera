import { BadRequestException } from '@nestjs/common';
import {
  VECTOR_DIMENSIONS,
  VectorFilter,
  VectorFilterSchema,
  buildFilterSql,
  toVectorLiteral,
} from '../vector-filter';

describe('buildFilterSql', () => {
  it('matches everything without a filter', () => {
    expect(buildFilterSql(undefined).text).toBe('TRUE');
  });

  it('binds a scalar equality as a parameter', () => {
    const built = buildFilterSql({ eq: ['status', 'PUBLISHED'] });
    expect(built.text).toBe('"status" = $1');
    expect(built.values).toEqual(['PUBLISHED']);
  });

  it('maps snake case fields to their columns', () => {
    expect(buildFilterSql({ eq: ['domain_id', 'd'] }).text).toBe('"domainId" = $1');
    expect(buildFilterSql({ eq: ['access_scope', 'PLATFORM'] }).text).toBe('"accessScope" = $1');
    expect(buildFilterSql({ eq: ['userId', 'u'] }).text).toBe('"userId" = $1');
    expect(buildFilterSql({ eq: ['memory_type', 'goal'] }).text).toBe('"memoryType" = $1');
  });

  it('tests membership of an array column for equality', () => {
    const built = buildFilterSql({ eq: ['concept_ids', 'c1'] });
    expect(built.text).toBe('$1 = ANY("conceptIds")');
    expect(built.values).toEqual(['c1']);
  });

  it('matches a scalar against a list', () => {
    const built = buildFilterSql({ any: ['tenant_id', ['t1', 't2']] });
    expect(built.text).toBe('"tenantId" = ANY($1::text[])');
    expect(built.values).toEqual([['t1', 't2']]);
  });

  it('matches an array column by overlap', () => {
    const built = buildFilterSql({ any: ['concept_ids', ['c1', 'c2']] });
    expect(built.text).toBe('"conceptIds" && $1::text[]');
    expect(built.values).toEqual([['c1', 'c2']]);
  });

  it('combines conditions with parentheses and keeps value order', () => {
    const built = buildFilterSql({
      and: [
        { eq: ['status', 'PUBLISHED'] },
        {
          or: [
            { eq: ['access_scope', 'PLATFORM'] },
            { and: [{ eq: ['access_scope', 'OWNER'] }, { eq: ['owner_id', 'actor'] }] },
          ],
        },
      ],
    });
    expect(built.text).toBe('("status" = $1 AND ("accessScope" = $2 OR ("accessScope" = $3 AND "ownerId" = $4)))');
    expect(built.values).toEqual(['PUBLISHED', 'PLATFORM', 'OWNER', 'actor']);
  });

  it('treats empty groups as the neutral element', () => {
    expect(buildFilterSql({ and: [] }).text).toBe('TRUE');
    expect(buildFilterSql({ or: [] }).text).toBe('FALSE');
    expect(buildFilterSql({ any: ['tenant_id', []] }).text).toBe('FALSE');
  });

  it('never places a value in the statement text', () => {
    const hostile = `x'; DROP TABLE "User"; --`;
    const built = buildFilterSql({ eq: ['owner_id', hostile] });
    expect(built.text).not.toContain('DROP');
    expect(built.values).toEqual([hostile]);
  });

  it('rejects a field that is not whitelisted', () => {
    expect(() => buildFilterSql({ eq: ['embedding', 'x'] } as unknown as VectorFilter)).toThrow(BadRequestException);
    expect(() => buildFilterSql({ any: ['id', ['x']] } as unknown as VectorFilter)).toThrow(BadRequestException);
  });

  it('rejects a filter nested too deep', () => {
    let filter: VectorFilter = { eq: ['status', 'PUBLISHED'] };
    for (let level = 0; level < 6; level += 1) filter = { and: [filter] };
    expect(() => buildFilterSql(filter)).toThrow(BadRequestException);
  });

  it('rejects a filter with too many nodes', () => {
    const leaves: VectorFilter[] = Array.from({ length: 16 }, () => ({ eq: ['status', 'PUBLISHED'] }));
    const filter: VectorFilter = { and: [{ and: leaves }, { and: leaves }, { and: leaves }] };
    expect(() => buildFilterSql(filter)).toThrow(BadRequestException);
  });
});

describe('VectorFilterSchema', () => {
  it('accepts every node kind', () => {
    const parsed = VectorFilterSchema.safeParse({
      and: [{ eq: ['status', 'PUBLISHED'] }, { or: [{ any: ['concept_ids', ['a']] }] }],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unknown fields, extra keys and empty values', () => {
    expect(VectorFilterSchema.safeParse({ eq: ['password', 'x'] }).success).toBe(false);
    expect(VectorFilterSchema.safeParse({ eq: ['status', 'x'], extra: true }).success).toBe(false);
    expect(VectorFilterSchema.safeParse({ eq: ['status', ''] }).success).toBe(false);
    expect(VectorFilterSchema.safeParse({ nope: [] }).success).toBe(false);
  });
});

describe('toVectorLiteral', () => {
  it('formats a vector for pgvector', () => {
    const embedding = Array.from({ length: VECTOR_DIMENSIONS }, (_, index) => (index === 1 ? 0.5 : 0));
    expect(toVectorLiteral(embedding).startsWith('[0,0.5,0,')).toBe(true);
  });

  it('rejects the wrong length and non finite numbers', () => {
    expect(() => toVectorLiteral([1, 2, 3])).toThrow(BadRequestException);
    const bad = Array.from({ length: VECTOR_DIMENSIONS }, () => 0);
    bad[7] = Number.NaN;
    expect(() => toVectorLiteral(bad)).toThrow(BadRequestException);
  });
});
