import { Injectable } from '@nestjs/common';
import { DEFAULT_JOB_ATTEMPTS, JobContext, JobHandler, UnknownJobError } from './job-handler';

@Injectable()
export class JobRegistry {
  private readonly handlers = new Map<string, JobHandler>();

  register(handler: JobHandler): void {
    if (this.handlers.has(handler.name)) {
      throw new Error(`Job ${handler.name} is already registered`);
    }
    this.handlers.set(handler.name, handler);
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }

  attemptsFor(name: string): number {
    return this.handlers.get(name)?.attempts ?? DEFAULT_JOB_ATTEMPTS;
  }

  names(): string[] {
    return [...this.handlers.keys()].sort();
  }

  async run(name: string, payload: unknown, context: JobContext): Promise<unknown> {
    const handler = this.handlers.get(name);
    if (!handler) throw new UnknownJobError(name);
    return handler.handle(payload, context);
  }
}
