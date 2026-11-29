import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface DailyLogEvent {
  userId: string;
  newDate: Date;
}

@Injectable()
export class DailyLogSseService {
  private readonly channel: SseChannel<DailyLogEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<DailyLogEvent>(bus, 'daily-log');
  }

  emitUpdate(userId: string) {
    this.channel.emit({ userId });
  }

  @OnEvent('daily-activity.created')
  handleActivityCreated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  @OnEvent('daily-activity.updated')
  handleActivityUpdated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  get events() {
    return this.channel.events;
  }
}
