import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface LeaderboardEvent {
  userId: string;
  newDate: Date;
}

@Injectable()
export class LeaderboardSseService {
  private readonly channel: SseChannel<LeaderboardEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<LeaderboardEvent>(bus, 'leaderboard');
  }

  emitUpdate(userId: string) {
    this.channel.emit({ userId });
  }

  @OnEvent('leaderboard.created')
  handleCreated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  @OnEvent('leaderboard.updated')
  handleUpdated(payload: any) {
    this.emitUpdate(payload.userId);
  }

  @OnEvent('leaderboard.deleted')
  handleDeleted(payload: any) {
    this.emitUpdate(payload.userId);
  }

  get events() {
    return this.channel.events;
  }
}
