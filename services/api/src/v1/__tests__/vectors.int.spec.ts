import { randomUUID } from 'crypto';
import { PrismaService } from '@/common/config/prisma/prisma.service';
import { databaseUrl, describeDb } from '@/test-utils/pg-fixtures';
import { VECTOR_DIMENSIONS, VectorFilter } from '@/v1/vectors/vector-filter';
import { VectorsService } from '@/v1/vectors/vectors.service';

function axis(index: number, weight = 1): number[] {
  const vector = new Array<number>(VECTOR_DIMENSIONS).fill(0);
  vector[index] = weight;
  return vector;
}

describeDb('vector storage on pgvector (requires TEST_DATABASE_URL)', () => {
  let prisma: PrismaService;
  let vectors: VectorsService;
  const tag = randomUUID().slice(0, 8);
  const domain = `dom-${tag}`;
  const id = (name: string) => `${tag}:${name}`;

  const metadata = (extra: Record<string, unknown>) => ({
    source: `src-${tag}`,
    status: 'PUBLISHED',
    domain_id: domain,
    access_scope: 'PLATFORM',
    concept_ids: [],
    ...extra,
  });

  const scopeFilter = (actor: string, tenants: string[], concepts: string[] = []): VectorFilter => {
    const access: VectorFilter[] = [
      { eq: ['access_scope', 'PLATFORM'] },
      { and: [{ eq: ['access_scope', 'OWNER'] }, { eq: ['owner_id', actor] }] },
    ];
    if (tenants.length) access.push({ and: [{ eq: ['access_scope', 'TENANT'] }, { any: ['tenant_id', tenants] }] });
    const must: VectorFilter[] = [{ eq: ['status', 'PUBLISHED'] }, { eq: ['domain_id', domain] }, { or: access }];
    if (concepts.length) must.push({ any: ['concept_ids', concepts] });
    return { and: must };
  };

  const chunkIds = (matches: { chunkId: string }[]) => matches.map((match) => match.chunkId.replace(`${tag}:`, ''));

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    vectors = new VectorsService(prisma);

    await vectors.upsert('knowledge', [
      { chunkId: id('platform'), text: 'platform chunk', embedding: axis(0), metadata: metadata({ concept_ids: ['c-a'] }) },
      { chunkId: id('owner-a'), text: 'owned by a', embedding: axis(1), metadata: metadata({ access_scope: 'OWNER', owner_id: 'user-a' }) },
      { chunkId: id('owner-b'), text: 'owned by b', embedding: axis(1, 0.9), metadata: metadata({ access_scope: 'OWNER', owner_id: 'user-b' }) },
      { chunkId: id('tenant-1'), text: 'tenant one', embedding: axis(2), metadata: metadata({ access_scope: 'TENANT', tenant_id: 'ten-1', concept_ids: ['c-b'] }) },
      { chunkId: id('draft'), text: 'draft chunk', embedding: axis(0, 0.99), metadata: metadata({ status: 'DRAFT' }) },
      { chunkId: id('other-domain'), text: 'other domain', embedding: axis(0, 0.98), metadata: metadata({ domain_id: `other-${tag}` }) },
    ]);
  });

  afterAll(async () => {
    await prisma.$executeRaw`DELETE FROM "VectorChunk" WHERE "chunkId" LIKE ${`${tag}:%`}`;
    await prisma.$disconnect();
  });

  it('returns the nearest chunk first with a cosine score', async () => {
    const found = await vectors.search('knowledge', axis(0), 3, scopeFilter('nobody', []));
    expect(chunkIds(found)[0]).toBe('platform');
    expect(found[0]?.score).toBeCloseTo(1, 5);
    expect(found[0]?.text).toBe('platform chunk');
    expect(found[0]?.metadata).toMatchObject({ domain_id: domain, concept_ids: ['c-a'] });
  });

  it('hides drafts and other domains', async () => {
    const found = await vectors.search('knowledge', axis(0), 20, scopeFilter('nobody', []));
    expect(chunkIds(found)).not.toContain('draft');
    expect(chunkIds(found)).not.toContain('other-domain');
  });

  it('shows owned chunks only to the owner', async () => {
    const forA = chunkIds(await vectors.search('knowledge', axis(1), 20, scopeFilter('user-a', [])));
    const forB = chunkIds(await vectors.search('knowledge', axis(1), 20, scopeFilter('user-b', [])));
    expect(forA).toContain('owner-a');
    expect(forA).not.toContain('owner-b');
    expect(forB).toContain('owner-b');
    expect(forB).not.toContain('owner-a');
  });

  it('shows tenant chunks only to members of that tenant', async () => {
    const member = chunkIds(await vectors.search('knowledge', axis(2), 20, scopeFilter('nobody', ['ten-1'])));
    const outsider = chunkIds(await vectors.search('knowledge', axis(2), 20, scopeFilter('nobody', ['ten-2'])));
    expect(member).toContain('tenant-1');
    expect(outsider).not.toContain('tenant-1');
  });

  it('narrows by concept overlap', async () => {
    const found = chunkIds(await vectors.search('knowledge', axis(0), 20, scopeFilter('nobody', ['ten-1'], ['c-b'])));
    expect(found).toEqual(['tenant-1']);
  });

  it('keeps the memory collection apart from knowledge', async () => {
    await vectors.upsert('memory', [
      { chunkId: id('memory-1'), text: 'likes graphs', embedding: axis(5), metadata: { userId: `u-${tag}`, memory_type: 'preference' } },
      { chunkId: id('memory-2'), text: 'other user', embedding: axis(5), metadata: { userId: `v-${tag}`, memory_type: 'preference' } },
    ]);
    const memory = await vectors.search('memory', axis(5), 10, { and: [{ eq: ['userId', `u-${tag}`] }, { eq: ['memory_type', 'preference'] }] });
    expect(chunkIds(memory)).toEqual(['memory-1']);
    const knowledge = await vectors.search('knowledge', axis(5), 10, { eq: ['userId', `u-${tag}`] });
    expect(knowledge).toEqual([]);
  });

  it('upserts a chunk id in place', async () => {
    await vectors.upsert('knowledge', [
      { chunkId: id('platform'), text: 'platform chunk v2', embedding: axis(3), metadata: metadata({}) },
    ]);
    const rows = await prisma.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count FROM "VectorChunk" WHERE "chunkId" = ${id('platform')}`;
    expect(Number(rows[0]?.count)).toBe(1);
    const found = await vectors.search('knowledge', axis(3), 1, scopeFilter('nobody', []));
    expect(found[0]).toMatchObject({ text: 'platform chunk v2' });
  });

  it('prunes chunks of a source that are no longer kept', async () => {
    const pruned = await vectors.prune('knowledge', `src-${tag}`, [id('platform'), id('owner-a')]);
    expect(pruned).toBeGreaterThan(0);
    const remaining = chunkIds(await vectors.search('knowledge', axis(1), 20, { eq: ['domain_id', domain] }));
    expect(remaining.sort()).toEqual(['owner-a', 'platform']);
  });

  it('rejects an embedding of the wrong size', async () => {
    await expect(vectors.search('knowledge', [1, 2, 3], 1)).rejects.toThrow('embedding');
  });
});
