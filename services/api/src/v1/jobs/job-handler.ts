import { AiServiceError } from '@/common/ai-client/ai-service.error';

export const DEFAULT_JOB_ATTEMPTS = 3;

export interface JobContext {
  jobId: string;
  attempt: number;
  maxAttempts: number;
}

export interface JobHandler {
  readonly name: string;
  readonly attempts?: number;
  handle(payload: unknown, context: JobContext): Promise<unknown>;
}

export class NonRetryableJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonRetryableJobError';
  }
}

export class UnknownJobError extends Error {
  constructor(name: string) {
    super(`No handler is registered for job ${name}`);
    this.name = 'UnknownJobError';
  }
}

export const asJobError = (error: unknown): unknown =>
  error instanceof AiServiceError && !error.retryable ? new NonRetryableJobError(error.message) : error;
