import type { LandingConcept } from '~/lib/landing-graph';

export interface LayoutPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ConstellationLayout {
  readonly positions: ReadonlyMap<string, LayoutPoint>;
  readonly rank: ReadonlyMap<string, number>;
  readonly width: number;
  readonly height: number;
}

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

export function constellationLayout(concepts: readonly LandingConcept[], width = 8, laneGap = 0.27): ConstellationLayout {
  const depth = conceptDepths(concepts);
  const maxDepth = Math.max(1, ...depth.values());
  const order = new Map(concepts.map((concept, index) => [concept.id, index] as const));
  const columns = new Map<number, LandingConcept[]>();
  for (const concept of concepts) {
    const column = columns.get(depth.get(concept.id)!) ?? [];
    column.push(concept);
    columns.set(depth.get(concept.id)!, column);
  }

  const lane = new Map<string, number>();
  const positions = new Map<string, LayoutPoint>();
  const rank = new Map<string, number>();
  let tallest = 0;
  for (let d = 0; d <= maxDepth; d += 1) {
    const column = columns.get(d) ?? [];
    const pull = (concept: LandingConcept) => {
      const parents = concept.prerequisites.map((id) => lane.get(id)).filter((value): value is number => value !== undefined);
      return parents.length ? parents.reduce((sum, value) => sum + value, 0) / parents.length : 0;
    };
    const sorted = [...column].sort((a, b) => pull(a) - pull(b) || a.level - b.level || order.get(a.id)! - order.get(b.id)!);
    tallest = Math.max(tallest, sorted.length);
    sorted.forEach((concept, index) => {
      const y = (index - (sorted.length - 1) / 2) * laneGap;
      lane.set(concept.id, y);
      positions.set(concept.id, {
        x: (d / maxDepth - 0.5) * width,
        y: -y,
        z: -(concept.level - 1) * 0.42 + (index % 2 === 0 ? 0.16 : -0.16),
      });
      rank.set(concept.id, d / maxDepth);
    });
  }
  return { positions, rank, width, height: tallest * laneGap };
}

export function prerequisiteEdges(concepts: readonly LandingConcept[]): Array<{ from: string; to: string }> {
  return concepts.flatMap((concept) => concept.prerequisites.map((from) => ({ from, to: concept.id })));
}
