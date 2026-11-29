import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface StreakEvent {
  userId: string;
  newDate: Date;
}

@Injectable()
export class StreakSseService {
  private readonly channel: SseChannel<StreakEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<StreakEvent>(bus, 'streak');
  }

  emitUpdate(userId: string) {
    this.channel.emit({ userId });
  }

  @OnEvent('streak.created')
  handleStreakCreated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  @OnEvent('streak.updated')
  handleStreakUpdated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  get events() {
    return this.channel.events;
  }
}
