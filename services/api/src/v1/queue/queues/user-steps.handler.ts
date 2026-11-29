import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { StepsRepo } from '@/v1/curriculum/steps/steps.repo';
import { UserStepsRepo } from '@/v1/learning/user-steps/user-steps.repo';
import { UserStepsSseService } from '@/v1/sse/user-steps-sse/user-steps-sse.service';
import { AiServiceClient, AiServiceRequest, deriveIdempotencyKey } from '@/common/ai-client/ai-service.client';
import { AiServiceError } from '@/common/ai-client/ai-service.error';
import { JobContext, JobHandler, asJobError } from '../../jobs/job-handler';
import { JOB_NAMES } from '../../jobs/job-names';
import { JobRegistry } from '../../jobs/job-registry.service';
import { JobsService } from '../../jobs/jobs.service';
import { UserStepJob, readUserStepJob, readUserStepsJob } from '../queue-payloads';

const MAX_CALL_ATTEMPTS = 3;
const GENERATE_TIMEOUT_MS = 120_000;

interface LessonStep {
  id: string;
  sortOrder: number;
}

@Injectable()
export class UserStepsDispatchHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.userStepsGenerate;
  private readonly logger = new Logger(UserStepsDispatchHandler.name);

  constructor(
    private readonly registry: JobRegistry,
    private readonly stepsRepo: StepsRepo,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  async handle(payload: unknown) {
    const data = readUserStepsJob(payload);
    const { data: steps } = await this.stepsRepo.findAll({ lessonId: data.lessonId, sort: 'sortOrder:asc' });
    const lessonSteps = steps as LessonStep[];

    for (const step of lessonSteps) {
      const job: UserStepJob = { ...data, stepId: step.id, sortOrder: step.sortOrder, stepCount: lessonSteps.length };
      await this.jobs.enqueue(JOB_NAMES.userStepGenerate, job, {
        dedupeId: `${JOB_NAMES.userStepGenerate}:${data.userId}:${data.lessonId}:${step.id}`,
      });
    }

    this.logger.log(`Queued ${lessonSteps.length} step jobs for lesson ${data.lessonId}`);
    return { message: 'Steps generation queued', steps: lessonSteps.length };
  }
}

@Injectable()
export class UserStepJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.userStepGenerate;
  private retryDelayMs = 800;

  constructor(
    private readonly registry: JobRegistry,
    private readonly ai: AiServiceClient,
    private readonly userStepsRepo: UserStepsRepo,
    private readonly userStepsSseService: UserStepsSseService,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  private async retry<T>(call: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_CALL_ATTEMPTS; attempt += 1) {
      try {
        return await call();
      } catch (error) {
        lastError = error;
        if (error instanceof AiServiceError && !error.retryable) throw error;
        if (attempt < MAX_CALL_ATTEMPTS) {
          await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs));
        }
      }
    }
    throw lastError;
  }

  private request(context: JobContext, userId: string, path: string, body: Record<string, unknown>, timeoutMs?: number): AiServiceRequest {
    return {
      path,
      body,
      actingUserId: userId,
      idempotencyKey: deriveIdempotencyKey([this.name, context.jobId, path, JSON.stringify(body)]),
      traceId: `${this.name}-${context.jobId}`,
      timeoutMs,
    };
  }

  private userStepItems(generated: unknown): Record<string, unknown>[] {
    const items = Array.isArray(generated) ? generated : [generated];
    const valid = items.length > 0 && items.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item));
    if (!valid) throw new AiServiceError('AI service returned no user steps', null, true);
    return items as Record<string, unknown>[];
  }

  async handle(payload: unknown, context: JobContext) {
    const { userId, topicId, lessonId, learningStyleId, stepId, sortOrder, stepCount } = readUserStepJob(payload);

    try {
      const generated = await this.retry(() =>
        this.ai.post<unknown>(
          this.request(context, userId, '/users-steps/generate', { topicId, lessonId, learningStyleId, targetStepId: stepId }, GENERATE_TIMEOUT_MS),
        ),
      );

      const rows = this.userStepItems(generated).map((item, index) => ({
        ...item,
        order: sortOrder * 10 + index,
        isUnlocked: sortOrder === 1 && index === 0,
      }));
      const created = await this.userStepsRepo.create(rows as any);
      this.userStepsSseService.emitUpdate(userId, stepId, sortOrder === stepCount);

      for (const userStep of Array.isArray(created) ? created : [created]) {
        const chat = userStep.chat;
        const message = chat?.messages[0];
        await this.retry(() =>
          this.ai.post(
            this.request(context, userId, '/learning/generate-material', {
              topicId,
              lessonId,
              learningStyleId,
              stepId,
              userStepId: userStep.id,
              messageId: message?.id,
              chatId: chat?.id,
            }),
          ),
        );
      }
    } catch (error) {
      throw asJobError(error);
    }

    return { message: 'Step generation done', stepId };
  }
}
