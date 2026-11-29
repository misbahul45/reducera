import { NonRetryableJobError } from '../job-handler';
import { JobRegistry } from '../job-registry.service';
import { JobsController } from '../jobs.controller';

const makeRes = () => ({ status: jest.fn().mockReturnThis(), setHeader: jest.fn().mockReturnThis() });

describe('JobsController', () => {
  let registry: JobRegistry;
  let handle: jest.Mock;
  let controller: JobsController;

  beforeEach(() => {
    registry = new JobRegistry();
    handle = jest.fn().mockResolvedValue('ok');
    registry.register({ name: 'a.job', handle });
    controller = new JobsController(registry);
  });

  it('runs the job and reports it done', async () => {
    const res = makeRes();

    const result = await controller.run('a.job', { n: 1 }, undefined, 'msg-9', res as any);

    expect(result).toEqual({ status: 'done', job: 'a.job' });
    expect(handle).toHaveBeenCalledWith({ n: 1 }, { jobId: 'msg-9', attempt: 1, maxAttempts: 3 });
    expect(res.status).not.toHaveBeenCalled();
  });

  it('counts the attempt from the retried header and ignores a bad one', async () => {
    await controller.run('a.job', {}, '2', 'm', makeRes() as any);
    await controller.run('a.job', {}, 'nonsense', 'm', makeRes() as any);
    await controller.run('a.job', {}, '-4', 'm', makeRes() as any);

    expect(handle.mock.calls.map((call) => call[1].attempt)).toEqual([3, 1, 1]);
  });

  it('answers an unknown job as non retryable', async () => {
    const res = makeRes();

    const result = await controller.run('missing.job', {}, undefined, 'm', res as any);

    expect(res.status).toHaveBeenCalledWith(489);
    expect(res.setHeader).toHaveBeenCalledWith('Upstash-NonRetryable-Error', 'true');
    expect(result).toMatchObject({ status: 'rejected' });
  });

  it('answers a non retryable failure with 489 and no retry', async () => {
    handle.mockRejectedValue(new NonRetryableJobError('refused'));
    const res = makeRes();

    const result = await controller.run('a.job', {}, undefined, 'm', res as any);

    expect(res.status).toHaveBeenCalledWith(489);
    expect(result).toEqual({ status: 'rejected', reason: 'refused' });
  });

  it('lets any other failure through so the delivery is retried', async () => {
    handle.mockRejectedValue(new Error('database down'));
    const res = makeRes();

    await expect(controller.run('a.job', {}, undefined, 'm', res as any)).rejects.toThrow('database down');
    expect(res.status).not.toHaveBeenCalled();
  });
});
