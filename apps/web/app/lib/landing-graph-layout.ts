import type { LandingConcept } from '~/lib/landing-graph';

export interface LayoutPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SphereLayout {
  readonly positions: ReadonlyMap<string, LayoutPoint>;
  readonly rank: ReadonlyMap<string, number>;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function conceptDepths(concepts: readonly LandingConcept[]): Map<string, number> {
  const byId = new Map(concepts.map((concept) => [concept.id, concept] as const));
  const memo = new Map<string, number>();
  const depthOf = (id: string): number => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const concept = byId.get(id);
    const depth = !concept || concept.prerequisites.length === 0 ? 0 : 1 + Math.max(...concept.prerequisites.map(depthOf));
    memo.set(id, depth);
    return depth;
  };
  for (const concept of concepts) depthOf(concept.id);
  return memo;
}

export function sphereLayout(concepts: readonly LandingConcept[], radius = 1): SphereLayout {
  const depth = conceptDepths(concepts);
  const ordered = [...concepts].sort((a, b) => depth.get(a.id)! - depth.get(b.id)! || a.level - b.level);
  const positions = new Map<string, LayoutPoint>();
  const rank = new Map<string, number>();
  const count = ordered.length;
  ordered.forEach((concept, index) => {
    const y = -1 + (2 * (index + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const theta = index * GOLDEN_ANGLE;
    positions.set(concept.id, { x: Math.cos(theta) * ring * radius, y: y * radius * 0.94, z: Math.sin(theta) * ring * radius });
    rank.set(concept.id, index / count);
  });
  return { positions, rank };
}

export function prerequisiteEdges(concepts: readonly LandingConcept[]): Array<{ from: string; to: string }> {
  return concepts.flatMap((concept) => concept.prerequisites.map((from) => ({ from, to: concept.id })));
}
