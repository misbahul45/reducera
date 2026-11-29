import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface PersonalityQuizEvent {
  userId: string;
  personalityQuizId: string;
  newDate: Date;
}

@Injectable()
export class PersonalityQuizSseService {
  private readonly channel: SseChannel<PersonalityQuizEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<PersonalityQuizEvent>(bus, 'personality-quiz');
  }

  emitUpdate(data: { userId: string; personalityQuizId: string }) {
    this.channel.emit({ userId: data.userId, personalityQuizId: data.personalityQuizId });
  }

  @OnEvent('personalityQuiz.created')
  handleQuizCreated(payload: any) {
    this.emitUpdate({
      userId: payload.userId,
      personalityQuizId: payload.personalityQuizId,
    });
  }

  get events$() {
    return this.channel.events;
  }
}
