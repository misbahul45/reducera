import { firstValueFrom, timeout } from 'rxjs';
import { take, toArray } from 'rxjs/operators';
import { RedisService } from '@/common/config/redis/redis.service';
import { SseBusService, SseChannel } from '../sse-bus.service';

interface PingEvent {
  userId: string;
  newDate: Date;
}

const describeRedis = process.env.REDIS_HOST ? describe : describe.skip;

describeRedis('sse bus across instances (requires a reachable Redis)', () => {
  const redisServices: RedisService[] = [];
  const buses: SseBusService[] = [];

  const newInstance = () => {
    const redis = new RedisService();
    const bus = new SseBusService(redis);
    redisServices.push(redis);
    buses.push(bus);
    return bus;
  };

  afterAll(async () => {
    await Promise.all(buses.map((bus) => bus.onModuleDestroy()));
    await Promise.all(redisServices.map((redis) => redis.onModuleDestroy()));
  });

  it('delivers a message published on one instance to a subscriber on another', async () => {
    const holder = newInstance();
    const writer = newInstance();
    const received = firstValueFrom(holder.events('t-cross').pipe(timeout(3000)));
    await holder.ready();

    writer.publish('t-cross', { userId: 'u-1', n: 1 });

    await expect(received).resolves.toEqual({ userId: 'u-1', n: 1 });
  });

  it('also delivers to a subscriber on the publishing instance itself', async () => {
    const single = newInstance();
    const received = firstValueFrom(single.events('t-self').pipe(timeout(3000)));
    await single.ready();

    single.publish('t-self', { userId: 'u-2' });

    await expect(received).resolves.toEqual({ userId: 'u-2' });
  });

  it('keeps topics apart', async () => {
    const holder = newInstance();
    const writer = newInstance();
    const collected = firstValueFrom(holder.events('t-a').pipe(take(1), toArray(), timeout(3000)));
    await holder.ready();

    writer.publish('t-b', { userId: 'other' });
    writer.publish('t-a', { userId: 'mine' });

    await expect(collected).resolves.toEqual([{ userId: 'mine' }]);
  });

  it('ignores a malformed message and keeps working', async () => {
    const holder = newInstance();
    const raw = new RedisService();
    redisServices.push(raw);
    const received = firstValueFrom(holder.events('t-bad').pipe(timeout(3000)));
    await holder.ready();

    await raw.client.publish('sse:t-bad', 'not json');
    await raw.client.publish('sse:t-bad', JSON.stringify({ userId: 'ok' }));

    await expect(received).resolves.toEqual({ userId: 'ok' });
  });

  it('hands consumers a real Date on the typed channel', async () => {
    const holder = newInstance();
    const writer = newInstance();
    const hearing = new SseChannel<PingEvent>(holder, 't-typed');
    const speaking = new SseChannel<PingEvent>(writer, 't-typed');
    const received = firstValueFrom(hearing.events.pipe(timeout(3000)));
    await holder.ready();

    speaking.emit({ userId: 'u-3' });

    const event = await received;
    expect(event.userId).toBe('u-3');
    expect(event.newDate).toBeInstanceOf(Date);
    expect(Math.abs(event.newDate.getTime() - Date.now())).toBeLessThan(5000);
  });
});

describe('sse bus when Redis cannot publish', () => {
  const fakeSubscriber = () => ({ on: jest.fn(), psubscribe: jest.fn().mockResolvedValue(undefined), quit: jest.fn().mockResolvedValue('OK') });

  it('falls back to local delivery so one instance still works', async () => {
    const redis = {
      client: {
        publish: jest.fn().mockRejectedValue(new Error('down')),
        duplicate: () => fakeSubscriber(),
      },
    } as unknown as RedisService;
    const bus = new SseBusService(redis);
    const received = firstValueFrom(bus.events('t-local').pipe(timeout(1000)));

    bus.publish('t-local', { userId: 'u-4' });

    await expect(received).resolves.toEqual({ userId: 'u-4' });
  });

  it('subscribes once for any number of listeners', () => {
    const subscriber = fakeSubscriber();
    const duplicate = jest.fn().mockReturnValue(subscriber);
    const bus = new SseBusService({ client: { publish: jest.fn(), duplicate } } as unknown as RedisService);

    bus.events('a').subscribe();
    bus.events('b').subscribe();
    bus.events('a').subscribe();

    expect(duplicate).toHaveBeenCalledTimes(1);
    expect(subscriber.psubscribe).toHaveBeenCalledWith('sse:*');
  });

  it('publishes to a prefixed channel as JSON', () => {
    const publish = jest.fn().mockResolvedValue(1);
    const bus = new SseBusService({ client: { publish, duplicate: jest.fn() } } as unknown as RedisService);

    bus.publish('topic', { userId: 'u-5' });

    expect(publish).toHaveBeenCalledWith('sse:topic', JSON.stringify({ userId: 'u-5' }));
  });

  it('is quiet on destroy when it never subscribed', async () => {
    const bus = new SseBusService({ client: {} } as unknown as RedisService);

    await expect(bus.onModuleDestroy()).resolves.toBeUndefined();
  });
});
