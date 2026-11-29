import { NonRetryableJobError, UnknownJobError } from '../job-handler';
import { JobRegistry } from '../job-registry.service';
import { JobsService, jobUrl, qstashDeduplicationId } from '../jobs.service';

const publishJSON = jest.fn();
const ClientMock = jest.fn().mockImplementation(() => ({ publishJSON }));

jest.mock('@upstash/qstash', () => ({ Client: function (options: unknown) { return ClientMock(options); } }));

const ENV_KEYS = ['JOBS_BACKEND', 'JOBS_INLINE_BACKOFF_MS', 'API_PUBLIC_URL', 'APP_VERSION', 'QSTASH_TOKEN', 'QSTASH_URL'];
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  process.env.JOBS_INLINE_BACKOFF_MS = '0';
  publishJSON.mockReset().mockResolvedValue({ messageId: 'msg-1' });
  ClientMock.mockClear();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('JobRegistry', () => {
  it('runs the handler registered under a name', async () => {
    const registry = new JobRegistry();
    const handle = jest.fn().mockResolvedValue('result');
    registry.register({ name: 'a.job', handle });

    await expect(registry.run('a.job', { x: 1 }, { jobId: 'j', attempt: 1, maxAttempts: 3 })).resolves.toBe('result');
    expect(handle).toHaveBeenCalledWith({ x: 1 }, { jobId: 'j', attempt: 1, maxAttempts: 3 });
  });

  it('refuses a second handler for the same name and an unknown name', async () => {
    const registry = new JobRegistry();
    registry.register({ name: 'a.job', handle: jest.fn() });

    expect(() => registry.register({ name: 'a.job', handle: jest.fn() })).toThrow('already registered');
    await expect(registry.run('b.job', {}, { jobId: 'j', attempt: 1, maxAttempts: 3 })).rejects.toBeInstanceOf(UnknownJobError);
  });

  it('knows the attempts of a handler and defaults to three', () => {
    const registry = new JobRegistry();
    registry.register({ name: 'one.shot', attempts: 1, handle: jest.fn() });
    registry.register({ name: 'normal', handle: jest.fn() });

    expect(registry.attemptsFor('one.shot')).toBe(1);
    expect(registry.attemptsFor('normal')).toBe(3);
    expect(registry.attemptsFor('missing')).toBe(3);
    expect(registry.names()).toEqual(['normal', 'one.shot']);
  });
});

describe('jobUrl', () => {
  it('builds the endpoint from the public origin and the api version', () => {
    expect(jobUrl('a.job', { API_PUBLIC_URL: 'https://api.example.com/', APP_VERSION: 'v2' })).toBe('https://api.example.com/api/v2/internal/jobs/a.job');
    expect(jobUrl('a.job', { API_PUBLIC_URL: 'https://api.example.com' })).toBe('https://api.example.com/api/v1/internal/jobs/a.job');
  });

  it('needs a public origin', () => {
    expect(() => jobUrl('a.job', {})).toThrow('API_PUBLIC_URL');
  });
});

describe('JobsService with the inline backend', () => {
  const build = (handle: jest.Mock, attempts?: number) => {
    const registry = new JobRegistry();
    registry.register({ name: 'a.job', attempts, handle });
    return new JobsService(registry);
  };

  it('runs the handler after enqueue returns and hands back an id', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const jobs = build(handle);

    const { id } = await jobs.enqueue('a.job', { n: 1 });
    expect(id).toBeTruthy();
    expect(handle).not.toHaveBeenCalled();

    await flush();

    expect(handle).toHaveBeenCalledWith({ n: 1 }, { jobId: id, attempt: 1, maxAttempts: 3 });
  });

  it('retries a failing handler up to its attempts with the attempt number', async () => {
    const handle = jest.fn().mockRejectedValue(new Error('down'));

    await build(handle).runWithRetries('a.job', {}, 'j');

    expect(handle.mock.calls.map((call) => call[1].attempt)).toEqual([1, 2, 3]);
  });

  it('stops at the first success', async () => {
    const handle = jest.fn().mockRejectedValueOnce(new Error('once')).mockResolvedValue(undefined);

    await build(handle).runWithRetries('a.job', {}, 'j');

    expect(handle).toHaveBeenCalledTimes(2);
  });

  it('never retries a non retryable failure', async () => {
    const handle = jest.fn().mockRejectedValue(new NonRetryableJobError('refused'));

    await build(handle).runWithRetries('a.job', {}, 'j');

    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('honours a handler that wants a single attempt', async () => {
    const handle = jest.fn().mockRejectedValue(new Error('down'));

    await build(handle, 1).runWithRetries('a.job', {}, 'j');

    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('refuses to enqueue a job nobody handles', async () => {
    await expect(build(jest.fn()).enqueue('missing.job', {})).rejects.toThrow('No handler');
  });

  it('refuses an unsupported backend', async () => {
    process.env.JOBS_BACKEND = 'bullmq';

    await expect(build(jest.fn()).enqueue('a.job', {})).rejects.toThrow('Unsupported JOBS_BACKEND');
  });
});

describe('JobsService with the qstash backend', () => {
  beforeEach(() => {
    process.env.JOBS_BACKEND = 'qstash';
    process.env.API_PUBLIC_URL = 'https://api.example.com';
    process.env.QSTASH_TOKEN = 'token';
  });

  const build = (attempts?: number) => {
    const registry = new JobRegistry();
    registry.register({ name: 'a.job', attempts, handle: jest.fn() });
    return new JobsService(registry);
  };

  it('publishes the payload to the job endpoint with retries one fewer than attempts', async () => {
    const result = await build().enqueue('a.job', { n: 1 });

    expect(result).toEqual({ id: 'msg-1' });
    expect(publishJSON).toHaveBeenCalledWith({ url: 'https://api.example.com/api/v1/internal/jobs/a.job', body: { n: 1 }, retries: 2 });
  });

  it('passes a dedupe id and a delay when given', async () => {
    await build(1).enqueue('a.job', {}, { dedupeId: 'run-1', delaySeconds: 30 });

    expect(publishJSON).toHaveBeenCalledWith(expect.objectContaining({ retries: 0, deduplicationId: 'run-1', delay: 30 }));
  });

  it('never sends a colon in the deduplication id, which QStash refuses', async () => {
    await build(1).enqueue('a.job', {}, { dedupeId: 'user-steps.generate:user-1:lesson-1:step-1' });

    expect(publishJSON).toHaveBeenCalledWith(expect.objectContaining({ deduplicationId: 'user-steps.generate-user-1-lesson-1-step-1' }));
  });

  it('keeps two different steps on two different deduplication ids', () => {
    const first = qstashDeduplicationId('user-steps.generate:u:l:step-1');
    const second = qstashDeduplicationId('user-steps.generate:u:l:step-2');

    expect(first).not.toEqual(second);
    expect(first).not.toContain(':');
  });

  it('builds the client once with the token and the optional base url', async () => {
    process.env.QSTASH_URL = 'http://qstash.local';
    const jobs = build();

    await jobs.enqueue('a.job', {});
    await jobs.enqueue('a.job', {});

    expect(ClientMock).toHaveBeenCalledTimes(1);
    expect(ClientMock).toHaveBeenCalledWith({ token: 'token', baseUrl: 'http://qstash.local' });
  });

  it('needs a token', async () => {
    delete process.env.QSTASH_TOKEN;

    await expect(build().enqueue('a.job', {})).rejects.toThrow('QSTASH_TOKEN');
  });
});
