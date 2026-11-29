import { Injectable, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { RedisService } from '@/common/config/redis/redis.service';

export const SSE_CHANNEL_PREFIX = 'sse:';

export interface SseBusMessage {
  topic: string;
  payload: Record<string, unknown>;
}

@Injectable()
export class SseBusService implements OnModuleDestroy {
  private readonly logger = new Logger(SseBusService.name);
  private readonly incoming$ = new Subject<SseBusMessage>();
  private subscriber?: Redis;
  private subscribed: Promise<void> = Promise.resolve();

  constructor(private readonly redis: RedisService) {}

  publish(topic: string, payload: Record<string, unknown>): void {
    this.redis.client.publish(`${SSE_CHANNEL_PREFIX}${topic}`, JSON.stringify(payload)).catch((error: Error) => {
      this.logger.warn(`publish to ${topic} failed, delivering locally only: ${error.message}`);
      this.incoming$.next({ topic, payload });
    });
  }

  events(topic: string): Observable<Record<string, unknown>> {
    this.ensureSubscribed();
    return this.incoming$.pipe(
      filter((message) => message.topic === topic),
      map((message) => message.payload),
    );
  }

  ready(): Promise<void> {
    return this.subscribed;
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.subscriber) return;
    try {
      await this.subscriber.quit();
    } catch {
      this.subscriber.disconnect();
    }
  }

  private ensureSubscribed(): void {
    if (this.subscriber) return;

    const subscriber = this.redis.client.duplicate();
    subscriber.on('error', (error: Error) => this.logger.warn(`subscriber error: ${error.message}`));
    subscriber.on('pmessage', (_pattern: string, channel: string, raw: string) => {
      try {
        this.incoming$.next({
          topic: channel.slice(SSE_CHANNEL_PREFIX.length),
          payload: JSON.parse(raw) as Record<string, unknown>,
        });
      } catch {
        this.logger.warn(`dropped a malformed message on ${channel}`);
      }
    });
    this.subscribed = subscriber
      .psubscribe(`${SSE_CHANNEL_PREFIX}*`)
      .then(() => undefined)
      .catch((error: Error) => {
        this.logger.error(`subscribe failed: ${error.message}`);
      });
    this.subscriber = subscriber;
  }
}

export class SseChannel<T extends { newDate: Date }> {
  constructor(
    private readonly bus: SseBusService,
    private readonly topic: string,
  ) {}

  emit(data: Omit<T, 'newDate'>): void {
    this.bus.publish(this.topic, { ...data, newDate: new Date().toISOString() });
  }

  get events(): Observable<T> {
    return this.bus
      .events(this.topic)
      .pipe(map((payload) => ({ ...payload, newDate: new Date(String(payload.newDate)) }) as unknown as T));
  }
}

@Module({
  providers: [SseBusService],
  exports: [SseBusService],
})
export class SseBusModule {}
