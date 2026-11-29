import { idCopy } from '~/landing/copy/id';
import { nodeStates, type NodeState } from '~/landing/graph-layout';
import { decideNextTopic, type NextTopicDecision } from '~/landing/policy';

export type { NodeState };

export interface StoryLearner {
  readonly mastery: Readonly<Record<string, number>>;
  readonly misconceptions: readonly string[];
}

export interface StoryFrame {
  readonly learner: StoryLearner;
  readonly decision: NextTopicDecision;
  readonly states: Readonly<Record<string, NodeState>>;
  readonly title: string;
  readonly verdict: string;
  readonly reason: string;
}

const EQUATION = 'l1-t01-accounting-equation';
const DEBIT_CREDIT = 'l1-t02-debits-credits';
const JOURNAL = 'l1-t03-journal-entries';

export const STORY_LEARNERS: readonly StoryLearner[] = [
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.42 }, misconceptions: [DEBIT_CREDIT] },
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.74 }, misconceptions: [] },
  { mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.74, [JOURNAL]: 0.78 }, misconceptions: [] },
];

export function conceptName(id: string): string {
  return (idCopy.common.topics as Record<string, string>)[id] ?? id;
}

export function formatScore(score: number): string {
  return score.toFixed(2).replace('.', ',');
}

function describe(learner: StoryLearner, decision: NextTopicDecision): Pick<StoryFrame, 'verdict' | 'reason'> {
  const name = conceptName(decision.topicId);
  if (decision.rationaleKind === 'remediation') {
    return {
      verdict: `Pulihkan dulu: ${name}`,
      reason: `Skormu ${formatScore(learner.mastery[decision.topicId] ?? 0)} dan ada miskonsepsi yang masih aktif.`,
    };
  }
  const prerequisite = decision.rationale.prerequisitesMet as readonly string[] | undefined;
  const met = prerequisite?.length ? conceptName(prerequisite[0]!) : null;
  return {
    verdict: `Berikutnya: ${name}`,
    reason: met ? `Prasyaratnya, ${met}, sudah kamu kuasai.` : 'Belum ada skor, jadi mulai dari dasar.',
  };
}

export function storyFrame(index: number): StoryFrame {
  const learner = STORY_LEARNERS[Math.max(0, Math.min(STORY_LEARNERS.length - 1, index))]!;
  const decision = decideNextTopic({ mastery: learner.mastery, activeMisconceptionTopicIds: learner.misconceptions });
  return {
    learner,
    decision,
    states: nodeStates(learner.mastery, decision),
    title: conceptName(decision.topicId),
    ...describe(learner, decision),
  };
}

export const STORY_FRAMES: readonly StoryFrame[] = STORY_LEARNERS.map((_, index) => storyFrame(index));
