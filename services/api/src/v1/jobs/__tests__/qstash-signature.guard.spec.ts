import { UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac } from 'crypto';
import { QStashSignatureGuard } from '../qstash-signature.guard';

const CURRENT = 'current-signing-key';
const NEXT = 'next-signing-key';
const BASE = 'https://api.example.com';
const PATH = '/api/v1/internal/jobs/a.job';
const BODY = '{"n":1}';

const b64url = (value: Buffer | string) => Buffer.from(value).toString('base64url');

const sign = (body: string, key = CURRENT, overrides: Record<string, unknown> = {}, url = `${BASE}${PATH}`) => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'Upstash',
    sub: url,
    iat: now,
    nbf: now,
    exp: now + 300,
    jti: `jti-${Math.random()}`,
    body: b64url(createHash('sha256').update(body).digest()),
    ...overrides,
  };
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify(claims));
  const signature = b64url(createHmac('sha256', key).update(`${head}.${payload}`).digest());
  return `${head}.${payload}.${signature}`;
};

const contextFor = (signature: string | undefined, body = BODY, originalUrl = PATH) => ({
  switchToHttp: () => ({
    getRequest: () => ({
      headers: signature === undefined ? {} : { 'upstash-signature': signature },
      rawBody: Buffer.from(body),
      originalUrl,
    }),
  }),
}) as any;

describe('QStashSignatureGuard', () => {
  const saved: Record<string, string | undefined> = {};
  let redis: { client: { set: jest.Mock } };
  let guard: QStashSignatureGuard;

  beforeEach(() => {
    for (const key of ['QSTASH_CURRENT_SIGNING_KEY', 'QSTASH_NEXT_SIGNING_KEY', 'API_PUBLIC_URL']) saved[key] = process.env[key];
    process.env.QSTASH_CURRENT_SIGNING_KEY = CURRENT;
    process.env.QSTASH_NEXT_SIGNING_KEY = NEXT;
    process.env.API_PUBLIC_URL = BASE;
    redis = { client: { set: jest.fn().mockResolvedValue('OK') } };
    guard = new QStashSignatureGuard(redis as any);
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('accepts a genuine delivery', async () => {
    await expect(guard.canActivate(contextFor(sign(BODY)))).resolves.toBe(true);
  });

  it('accepts a delivery signed with the next key during rotation', async () => {
    await expect(guard.canActivate(contextFor(sign(BODY, NEXT)))).resolves.toBe(true);
  });

  it('ignores a query string when it rebuilds the url', async () => {
    await expect(guard.canActivate(contextFor(sign(BODY), BODY, `${PATH}?x=1`))).resolves.toBe(true);
  });

  it.each([
    ['another key', () => contextFor(sign(BODY, 'other-key'))],
    ['a tampered body', () => contextFor(sign(BODY), '{"n":2}')],
    ['another url', () => contextFor(sign(BODY, CURRENT, {}, 'https://evil.example/x'))],
    ['an expired signature', () => contextFor(sign(BODY, CURRENT, { exp: Math.floor(Date.now() / 1000) - 600, nbf: Math.floor(Date.now() / 1000) - 900 }))],
    ['no signature', () => contextFor(undefined)],
    ['garbage', () => contextFor('not.a.jwt')],
  ])('refuses %s', async (_name, make) => {
    await expect(guard.canActivate(make())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(redis.client.set).not.toHaveBeenCalled();
  });

  it.each(['QSTASH_CURRENT_SIGNING_KEY', 'QSTASH_NEXT_SIGNING_KEY', 'API_PUBLIC_URL'])('refuses everything while %s is not configured', async (key) => {
    delete process.env[key];

    await expect(guard.canActivate(contextFor(sign(BODY)))).rejects.toThrow('credentials required');
  });

  it('refuses a delivery whose signature was already used', async () => {
    const signature = sign(BODY);
    redis.client.set.mockResolvedValueOnce('OK').mockResolvedValueOnce(null);

    await expect(guard.canActivate(contextFor(signature))).resolves.toBe(true);
    await expect(guard.canActivate(contextFor(signature))).rejects.toThrow('Replayed');
    expect(redis.client.set).toHaveBeenCalledWith(expect.stringMatching(/^jobs:replay:[0-9a-f]{64}$/), '1', 'EX', 360, 'NX');
  });

  it('keeps accepting genuine deliveries when the replay cache is down', async () => {
    redis.client.set.mockRejectedValue(new Error('redis down'));

    await expect(guard.canActivate(contextFor(sign(BODY)))).resolves.toBe(true);
  });
});
