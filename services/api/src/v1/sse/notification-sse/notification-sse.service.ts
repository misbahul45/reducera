import { Injectable } from '@nestjs/common';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface NotificationEvent {
  userId: string;
  newDate: Date;
}

@Injectable()
export class NotificationSseService {
  private readonly channel: SseChannel<NotificationEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<NotificationEvent>(bus, 'notification');
  }

  emitUpdate(userId: string) {
    this.channel.emit({ userId });
  }

  get events() {
    return this.channel.events;
  }
}
