export const JOB_NAMES = {
  knowledgeEmbed: 'knowledge.embed',
  userStepsGenerate: 'user-steps.generate',
  userStepGenerate: 'user-steps.generate-step',
  analyticsSnapshot: 'analytics.snapshot',
  reviewReminders: 'review.reminders',
  promptEvaluation: 'prompt.evaluate-canaries',
  promptBenchmark: 'prompt.benchmark',
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];
