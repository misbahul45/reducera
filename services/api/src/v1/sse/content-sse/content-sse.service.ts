import { Injectable } from '@nestjs/common';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface ContentEvent {
  newDate: Date;
  chatId: string;
}

@Injectable()
export class ContentSseService {
  private readonly channel: SseChannel<ContentEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<ContentEvent>(bus, 'content');
  }

  emitUpdate(chatId: string) {
    this.channel.emit({ chatId });
  }

  get events() {
    return this.channel.events;
  }
}
