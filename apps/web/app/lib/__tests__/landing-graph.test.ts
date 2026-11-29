import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANDING_CONCEPTS } from '~/lib/landing-graph';
import { LANDING_FACTS } from '~/lib/landing-facts';
import { LEVEL_ONE_TOPICS } from '~/landing/catalog';

interface SeedTopic {
  id: string;
  prerequisites: string[];
}

const seed = JSON.parse(
  readFileSync(join(__dirname, '../../../../../services/api/prisma/seed-data/golden-accounting-graph.json'), 'utf8'),
) as { levels: Array<{ id: number; topics: SeedTopic[] }> };

describe('landing concept graph', () => {
  it('mirrors every concept, level and prerequisite of the seed', () => {
    const fromSeed = seed.levels.flatMap((level) =>
      level.topics.map((topic) => ({ id: topic.id, level: level.id, prerequisites: topic.prerequisites })),
    );

    expect(LANDING_CONCEPTS.map((concept) => ({ ...concept, prerequisites: [...concept.prerequisites] }))).toEqual(fromSeed);
  });

  it('has as many concepts as the landing claims', () => {
    expect(LANDING_CONCEPTS).toHaveLength(LANDING_FACTS.concepts);
  });

  it('only points at concepts that exist', () => {
    const ids = new Set(LANDING_CONCEPTS.map((concept) => concept.id));

    expect(LANDING_CONCEPTS.flatMap((concept) => concept.prerequisites).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('agrees with the level one catalog the policy replica walks', () => {
    const levelOne = LANDING_CONCEPTS.filter((concept) => concept.level === 1).map(({ id, prerequisites }) => ({ id, prerequisites: [...prerequisites] }));

    expect(levelOne).toEqual(LEVEL_ONE_TOPICS.map(({ id, prerequisites }) => ({ id, prerequisites: [...prerequisites] })));
  });
});
