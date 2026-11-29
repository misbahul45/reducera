import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SseBusService, SseChannel } from '../sse-bus.service';

export interface UserStepsEvent {
  userId: string;
  stepId: string;
  newDate: Date;
  isDone: boolean;
}

@Injectable()
export class UserStepsSseService {
  private readonly channel: SseChannel<UserStepsEvent>;

  constructor(bus: SseBusService) {
    this.channel = new SseChannel<UserStepsEvent>(bus, 'user-steps');
  }

  emitUpdate(userId: string, stepId: string, isDone: boolean = false) {
    this.channel.emit({ userId, stepId, isDone });
  }

  @OnEvent('streak.created')
  handleStreakCreated(payload: any) {
    this.emitUpdate(payload.userId, payload.stepId);
  }

  @OnEvent('streak.updated')
  handleStreakUpdated(payload: any) {
    this.emitUpdate(payload.userId, payload.stepId);
  }

  get events() {
    return this.channel.events;
  }
}
