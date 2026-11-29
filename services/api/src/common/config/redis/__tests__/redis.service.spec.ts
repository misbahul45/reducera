const constructed: unknown[][] = [];

jest.mock('ioredis', () => ({
  __esModule: true,
  default: function (...args: unknown[]) {
    constructed.push(args);
    return { on: jest.fn(), ping: jest.fn(), quit: jest.fn(), disconnect: jest.fn(), duplicate: jest.fn() };
  },
}));

import { RedisService } from '../redis.service';

describe('RedisService connection settings', () => {
  const saved = { url: process.env.REDIS_URL, host: process.env.REDIS_HOST, port: process.env.REDIS_PORT };

  beforeEach(() => {
    constructed.length = 0;
    delete process.env.REDIS_URL;
    delete process.env.REDIS_HOST;
    delete process.env.REDIS_PORT;
  });

  afterAll(() => {
    for (const [key, value] of [['REDIS_URL', saved.url], ['REDIS_HOST', saved.host], ['REDIS_PORT', saved.port]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('connects to a managed Redis through its url, tls included', () => {
    process.env.REDIS_URL = 'rediss://default:secret@example.upstash.io:6379';

    new RedisService();

    expect(constructed).toHaveLength(1);
    expect(constructed[0]![0]).toBe('rediss://default:secret@example.upstash.io:6379');
    expect(constructed[0]![1]).toMatchObject({ maxRetriesPerRequest: 2, enableReadyCheck: true });
  });

  it('falls back to host and port when there is no url', () => {
    process.env.REDIS_HOST = 'redis';
    process.env.REDIS_PORT = '6380';

    new RedisService();

    expect(constructed[0]![0]).toMatchObject({ host: 'redis', port: 6380, maxRetriesPerRequest: 2 });
  });

  it('defaults to localhost', () => {
    new RedisService();

    expect(constructed[0]![0]).toMatchObject({ host: 'localhost', port: 6379 });
  });
});
