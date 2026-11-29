import { UserStepJobHandler, UserStepsDispatchHandler } from '../queues/user-steps.handler';
import { AiServiceError } from '@/common/ai-client/ai-service.error';
import { deriveIdempotencyKey } from '@/common/ai-client/ai-service.client';
import { NonRetryableJobError } from '../../jobs/job-handler';
import { JobRegistry } from '../../jobs/job-registry.service';

const LESSON = { userId: 'u-1', topicId: 't-1', lessonId: 'l-1', learningStyleId: 'ls-1', quizId: 'q-1' };
const STEP_JOB = { ...LESSON, stepId: 's-1', sortOrder: 1, stepCount: 2 };
const context = (jobId = '42') => ({ jobId, attempt: 1, maxAttempts: 3 });

describe('UserStepsDispatchHandler', () => {
  let stepsRepo: { findAll: jest.Mock };
  let jobs: { enqueue: jest.Mock };
  let registry: JobRegistry;
  let handler: UserStepsDispatchHandler;

  beforeEach(() => {
    stepsRepo = { findAll: jest.fn().mockResolvedValue({ data: [{ id: 's-1', sortOrder: 1 }, { id: 's-2', sortOrder: 2 }] }) };
    jobs = { enqueue: jest.fn().mockResolvedValue({ id: 'm' }) };
    registry = new JobRegistry();
    handler = new UserStepsDispatchHandler(registry, stepsRepo as any, jobs as any);
  });

  it('registers itself under its job name', () => {
    handler.onModuleInit();

    expect(registry.has('user-steps.generate')).toBe(true);
  });

  it('queues one job for every step of the lesson, each with its own dedupe id', async () => {
    const result = await handler.handle(LESSON);

    expect(stepsRepo.findAll).toHaveBeenCalledWith({ lessonId: 'l-1', sort: 'sortOrder:asc' });
    expect(jobs.enqueue).toHaveBeenCalledTimes(2);
    expect(jobs.enqueue).toHaveBeenNthCalledWith(
      1,
      'user-steps.generate-step',
      { ...LESSON, stepId: 's-1', sortOrder: 1, stepCount: 2 },
      { dedupeId: 'user-steps.generate-step:u-1:l-1:s-1' },
    );
    expect(jobs.enqueue.mock.calls[1][1]).toMatchObject({ stepId: 's-2', sortOrder: 2, stepCount: 2 });
    expect(jobs.enqueue.mock.calls[1][2]).toEqual({ dedupeId: 'user-steps.generate-step:u-1:l-1:s-2' });
    expect(result).toEqual({ message: 'Steps generation queued', steps: 2 });
  });

  it('queues nothing for a lesson without steps', async () => {
    stepsRepo.findAll.mockResolvedValue({ data: [] });

    await expect(handler.handle(LESSON)).resolves.toMatchObject({ steps: 0 });
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('never forwards a token left in an old job', async () => {
    await handler.handle({ ...LESSON, token: 'eyJ.legacy.jwt' });

    expect(JSON.stringify(jobs.enqueue.mock.calls)).not.toContain('eyJ.legacy.jwt');
  });

  it('refuses a job without its identifiers', async () => {
    await expect(handler.handle({ userId: 'u-1' })).rejects.toThrow();

    expect(stepsRepo.findAll).not.toHaveBeenCalled();
  });
});

describe('UserStepJobHandler', () => {
  let ai: { post: jest.Mock };
  let userStepsRepo: { create: jest.Mock };
  let sse: { emitUpdate: jest.Mock };
  let registry: JobRegistry;
  let handler: UserStepJobHandler;

  const pathsCalled = () => ai.post.mock.calls.map(([request]) => request.path);

  beforeEach(() => {
    ai = { post: jest.fn() };
    ai.post.mockImplementation(async ({ path }) => (path === '/users-steps/generate' ? [{ userId: 'u-1', title: 'Mulai', stepTemplateId: 's' }] : { task_id: 't', status: 'processing' }));
    userStepsRepo = {
      create: jest.fn(async (rows: any[]) => rows.map((row, index) => ({ id: `us-${row.order}-${index}`, chat: { id: `chat-${row.order}-${index}`, messages: [{ id: `msg-${row.order}-${index}` }] } }))),
    };
    sse = { emitUpdate: jest.fn() };
    registry = new JobRegistry();
    handler = new UserStepJobHandler(registry, ai as any, userStepsRepo as any, sse as any);
    (handler as any).retryDelayMs = 0;
  });

  it('registers itself under its job name', () => {
    handler.onModuleInit();

    expect(registry.has('user-steps.generate-step')).toBe(true);
  });

  it('generates the user steps of the step as the acting user and then the material of each', async () => {
    const result = await handler.handle(STEP_JOB, context());

    expect(pathsCalled()).toEqual(['/users-steps/generate', '/learning/generate-material']);
    expect(ai.post.mock.calls[0][0]).toMatchObject({
      actingUserId: 'u-1',
      body: { topicId: 't-1', lessonId: 'l-1', learningStyleId: 'ls-1', targetStepId: 's-1' },
    });
    expect(ai.post.mock.calls[1][0]).toMatchObject({
      actingUserId: 'u-1',
      body: { stepId: 's-1', userStepId: 'us-10-0', messageId: 'msg-10-0', chatId: 'chat-10-0' },
    });
    expect(result).toEqual({ message: 'Step generation done', stepId: 's-1' });
  });

  it('formats the created rows with the order and the unlock rule of the first step only', async () => {
    await handler.handle(STEP_JOB, context());
    await handler.handle({ ...STEP_JOB, stepId: 's-2', sortOrder: 2 }, context());

    expect(userStepsRepo.create.mock.calls[0][0]).toEqual([expect.objectContaining({ title: 'Mulai', order: 10, isUnlocked: true })]);
    expect(userStepsRepo.create.mock.calls[1][0]).toEqual([expect.objectContaining({ title: 'Mulai', order: 20, isUnlocked: false })]);
  });

  it('tells the learner a step arrived and whether it was the last one', async () => {
    await handler.handle(STEP_JOB, context());
    await handler.handle({ ...STEP_JOB, stepId: 's-2', sortOrder: 2 }, context());

    expect(sse.emitUpdate).toHaveBeenNthCalledWith(1, 'u-1', 's-1', false);
    expect(sse.emitUpdate).toHaveBeenNthCalledWith(2, 'u-1', 's-2', true);
  });

  it('never sends a token, in a header, a body or a key, and ignores one left in an old job', async () => {
    await handler.handle({ ...STEP_JOB, token: 'eyJ.legacy.jwt' }, context());

    const sent = JSON.stringify(ai.post.mock.calls);
    expect(sent).not.toContain('eyJ.legacy.jwt');
    expect(sent.toLowerCase()).not.toContain('authorization');
    expect(sent).not.toContain('"token"');
  });

  it('derives the same idempotency keys when the same job runs again and different keys for different calls', async () => {
    await handler.handle(STEP_JOB, context());
    const first = ai.post.mock.calls.map(([request]) => request.idempotencyKey);
    ai.post.mockClear();
    await handler.handle(STEP_JOB, { ...context(), attempt: 2 });
    const second = ai.post.mock.calls.map(([request]) => request.idempotencyKey);

    expect(second).toEqual(first);
    expect(new Set(first).size).toBe(first.length);
    expect(first[0]).toBe(
      deriveIdempotencyKey([
        'user-steps.generate-step',
        '42',
        '/users-steps/generate',
        JSON.stringify({ topicId: 't-1', lessonId: 'l-1', learningStyleId: 'ls-1', targetStepId: 's-1' }),
      ]),
    );
  });

  it('uses another set of keys for another job', async () => {
    await handler.handle(STEP_JOB, context('42'));
    const first = ai.post.mock.calls[0][0].idempotencyKey;
    ai.post.mockClear();

    await handler.handle(STEP_JOB, context('43'));

    expect(ai.post.mock.calls[0][0].idempotencyKey).not.toBe(first);
  });

  it('does not retry a refusal and ends the job as non retryable', async () => {
    ai.post.mockRejectedValue(new AiServiceError('refused', 422, false));

    await expect(handler.handle(STEP_JOB, context())).rejects.toBeInstanceOf(NonRetryableJobError);

    expect(ai.post).toHaveBeenCalledTimes(1);
    expect(sse.emitUpdate).not.toHaveBeenCalled();
  });

  it('retries a temporary failure three times and then rethrows the original error so the job is retried', async () => {
    const failure = new AiServiceError('later', 503, true);
    ai.post.mockRejectedValue(failure);

    await expect(handler.handle(STEP_JOB, context())).rejects.toBe(failure);

    expect(ai.post).toHaveBeenCalledTimes(3);
  });

  it('retries only the material call when the material call fails, not the step generation', async () => {
    let materialCalls = 0;
    ai.post.mockImplementation(async ({ path }) => {
      if (path === '/learning/generate-material') {
        materialCalls += 1;
        if (materialCalls === 1) throw new AiServiceError('later', 503, true);
        return { task_id: 't' };
      }
      return [{ userId: 'u-1', title: 'Mulai' }];
    });

    await handler.handle(STEP_JOB, context());

    expect(pathsCalled().filter((path) => path === '/users-steps/generate')).toHaveLength(1);
    expect(pathsCalled().filter((path) => path === '/learning/generate-material')).toHaveLength(2);
    expect(userStepsRepo.create).toHaveBeenCalledTimes(1);
  });

  it('does not ask for material when the user steps could not be stored', async () => {
    userStepsRepo.create.mockRejectedValueOnce(new Error('unique constraint'));

    await expect(handler.handle(STEP_JOB, context())).rejects.toThrow('unique constraint');

    expect(pathsCalled()).toEqual(['/users-steps/generate']);
    expect(sse.emitUpdate).not.toHaveBeenCalled();
  });

  it('treats an answer that is not a list or an object of user steps as a failure', async () => {
    ai.post.mockImplementation(async ({ path }) => (path === '/users-steps/generate' ? null : { task_id: 't' }));

    await expect(handler.handle(STEP_JOB, context())).rejects.toThrow();
    expect(userStepsRepo.create).not.toHaveBeenCalled();
  });

  it('refuses a job without its identifiers', async () => {
    await expect(handler.handle({ userId: 'u-1' }, context())).rejects.toThrow();

    expect(ai.post).not.toHaveBeenCalled();
  });
});
