import { nodeStates, type NodeState } from '~/landing/graph-layout';
import { decideNextTopic, type NextTopicDecision } from '~/landing/policy';
import { conceptName } from '~/lib/landing-concept-names';

export type { NodeState };
export { conceptName };

export interface StoryLearner {
  readonly mastery: Readonly<Record<string, number>>;
  readonly misconceptions: readonly string[];
}

export interface StoryFrame {
  readonly learner: StoryLearner;
  readonly decision: NextTopicDecision;
  readonly states: Readonly<Record<string, NodeState>>;
  readonly concept: string;
  readonly measured: { readonly name: string; readonly value: number; readonly isPrerequisite: boolean };
}

export const EQUATION = 'l1-t01-accounting-equation';
export const DEBIT_CREDIT = 'l1-t02-debits-credits';
export const JOURNAL = 'l1-t03-journal-entries';

export const STORY_LEARNERS: readonly StoryLearner[] = [
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.42 }, misconceptions: [DEBIT_CREDIT] },
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.74 }, misconceptions: [] },
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.74, [JOURNAL]: 0.78 }, misconceptions: [] },
];

export function formatScore(score: number): string {
  return score.toFixed(2).replace('.', ',');
}

export function formatPercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function frameFor(learner: StoryLearner): StoryFrame {
  const decision = decideNextTopic({ mastery: learner.mastery, activeMisconceptionTopicIds: learner.misconceptions });
  const prerequisites = (decision.rationale.prerequisitesMet as readonly string[] | undefined) ?? [];
  const measuredId = decision.rationaleKind === 'progression' && prerequisites.length ? prerequisites[0]! : decision.topicId;
  return {
    learner,
    decision,
    states: nodeStates(learner.mastery, decision),
    concept: conceptName(decision.topicId),
    measured: { name: conceptName(measuredId), value: learner.mastery[measuredId] ?? 0, isPrerequisite: measuredId !== decision.topicId },
  };
}

export function storyFrame(index: number): StoryFrame {
  return frameFor(STORY_LEARNERS[Math.max(0, Math.min(STORY_LEARNERS.length - 1, index))]!);
}

export const STORY_FRAMES: readonly StoryFrame[] = STORY_LEARNERS.map((_, index) => storyFrame(index));
