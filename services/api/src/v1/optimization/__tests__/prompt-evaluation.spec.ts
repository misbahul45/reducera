import { PromptEvaluationJobHandler } from '../prompt-evaluation.handler';
import { JobRegistry } from '../../jobs/job-registry.service';
import { CanarySweep } from '../prompt-registry.service';

const sweepOf = (overrides: Partial<CanarySweep> = {}): CanarySweep => ({
  inspected: 0,
  validated: [],
  rolledBack: [],
  undecided: [],
  failed: [],
  ...overrides,
});

const context = (jobId = '42') => ({ jobId, attempt: 1, maxAttempts: 3 });

describe('PromptEvaluationJobHandler', () => {
  let registry: { evaluateRunningCanaries: jest.Mock };
  let jobs: JobRegistry;
  let handler: PromptEvaluationJobHandler;

  beforeEach(() => {
    registry = { evaluateRunningCanaries: jest.fn().mockResolvedValue(sweepOf()) };
    jobs = new JobRegistry();
    handler = new PromptEvaluationJobHandler(jobs, registry as any);
  });

  it('registers itself under its job name', () => {
    handler.onModuleInit();

    expect(jobs.has('prompt.evaluate-canaries')).toBe(true);
  });

  it('sweeps the running canaries with a trace id derived from the job and returns the result', async () => {
    const sweep = sweepOf({ inspected: 2, rolledBack: ['tutor-chat@3'], undecided: ['tutor-chat@4'] });
    registry.evaluateRunningCanaries.mockResolvedValue(sweep);

    const result = await handler.handle({ trigger: 'cron' }, context('42'));

    expect(registry.evaluateRunningCanaries).toHaveBeenCalledWith('prompt-evaluation:42');
    expect(result).toBe(sweep);
  });

  it('does not fail the job when one canary could not be evaluated', async () => {
    registry.evaluateRunningCanaries.mockResolvedValue(sweepOf({ inspected: 1, failed: [{ label: 'tutor-chat@5', message: 'The version changed while it was evaluated' }] }));

    await expect(handler.handle({}, context('43'))).resolves.toMatchObject({ inspected: 1 });
  });

  it('lets a failure of the sweep itself reach the queue so the job is retried', async () => {
    registry.evaluateRunningCanaries.mockRejectedValue(new Error('database unavailable'));

    await expect(handler.handle({}, context('44'))).rejects.toThrow('database unavailable');
  });
});
