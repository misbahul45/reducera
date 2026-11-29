import { Injectable } from '@nestjs/common';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface ChatMessagesEvent {
  chatId: string;
  newDate: Date;
}

@Injectable()
export class ChatMessagesSseService {
  private readonly channel: SseChannel<ChatMessagesEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<ChatMessagesEvent>(bus, 'chat-messages');
  }

  emitUpdate(chatId: string) {
    this.channel.emit({ chatId });
  }

  get events() {
    return this.channel.events;
  }
}
