import { z } from 'zod';
import { QueueService } from '../queue.service';
import { KnowledgeJobSchema, UserStepJobSchema, UserStepsJobSchema, credentialFree } from '../queue-payloads';

const userStepsJob = {
  userId: 'u-1',
  topicId: 't-1',
  lessonId: 'l-1',
  learningStyleId: 'ls-1',
  quizId: 'q-1',
};

describe('QueueService', () => {
  let jobs: { enqueue: jest.Mock };
  let service: QueueService;

  beforeEach(() => {
    jobs = { enqueue: jest.fn().mockResolvedValue({ id: '1' }) };
    service = new QueueService(jobs as any);
  });

  it('queues a knowledge job with identifiers only', async () => {
    await service.addKnowledgeJob({ resourceId: 'r-1', userId: 'u-1' });

    expect(jobs.enqueue).toHaveBeenCalledWith('knowledge.embed', { resourceId: 'r-1', userId: 'u-1' });
  });

  it('queues a user steps job with identifiers only', async () => {
    await service.addUserStepsJob(userStepsJob);

    expect(jobs.enqueue).toHaveBeenCalledWith('user-steps.generate', userStepsJob);
  });

  it.each(['token', 'accessToken', 'authorization', 'cookie'])('refuses a user steps job that carries %s', async (key) => {
    await expect(service.addUserStepsJob({ ...userStepsJob, [key]: 'secret-value' } as any)).rejects.toThrow();

    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('refuses a knowledge job that carries a token', async () => {
    await expect(service.addKnowledgeJob({ resourceId: 'r-1', userId: 'u-1', token: 'jwt' } as any)).rejects.toThrow();

    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('refuses a job with a missing identifier', async () => {
    await expect(service.addUserStepsJob({ ...userStepsJob, lessonId: undefined } as any)).rejects.toThrow();
    await expect(service.addKnowledgeJob({ resourceId: 'r-1' } as any)).rejects.toThrow();
  });
});

describe('job payload schemas', () => {
  it.each([
    ['UserStepsJobSchema', UserStepsJobSchema],
    ['UserStepJobSchema', UserStepJobSchema],
    ['KnowledgeJobSchema', KnowledgeJobSchema],
  ])('%s has no field that looks like a credential', (_name, schema) => {
    expect(Object.keys(schema.shape).filter((key) => /token|authorization|secret|password|cookie/i.test(key))).toEqual([]);
  });

  it('credentialFree rejects a schema that gains a credential-like field', () => {
    expect(() => credentialFree(z.object({ userId: z.string(), accessToken: z.string() }))).toThrow(/accessToken/);
    expect(() => credentialFree(z.object({ userId: z.string() }))).not.toThrow();
  });
});
