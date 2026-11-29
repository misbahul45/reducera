import { Injectable, Logger } from '@nestjs/common';
import { Client } from '@upstash/qstash';
import { randomUUID } from 'crypto';
import { NonRetryableJobError } from './job-handler';
import { JobRegistry } from './job-registry.service';

export interface EnqueueOptions {
  dedupeId?: string;
  delaySeconds?: number;
}

export interface EnqueuedJob {
  id: string;
}

const DEFAULT_INLINE_BACKOFF_MS = 5000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const qstashDeduplicationId = (value: string): string => value.replace(/:/g, '-');

export const jobUrl = (name: string, env: NodeJS.ProcessEnv = process.env): string => {
  const base = (env.API_PUBLIC_URL ?? '').replace(/\/+$/, '');
  if (!base) throw new Error('API_PUBLIC_URL is not configured');
  return `${base}/api/${env.APP_VERSION ?? 'v1'}/internal/jobs/${name}`;
};

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);
  private client?: Client;

  constructor(private readonly registry: JobRegistry) {}

  async enqueue(name: string, payload: unknown, options: EnqueueOptions = {}): Promise<EnqueuedJob> {
    const backend = process.env.JOBS_BACKEND ?? 'inline';
    if (backend === 'qstash') return this.publish(name, payload, options);
    if (backend === 'inline') return this.runInline(name, payload);
    throw new Error(`Unsupported JOBS_BACKEND '${backend}'; use 'qstash' or 'inline'`);
  }

  async runWithRetries(name: string, payload: unknown, jobId: string): Promise<void> {
    const maxAttempts = this.registry.attemptsFor(name);
    const backoff = Number(process.env.JOBS_INLINE_BACKOFF_MS ?? DEFAULT_INLINE_BACKOFF_MS);

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.registry.run(name, payload, { jobId, attempt, maxAttempts });
        return;
      } catch (error) {
        if (error instanceof NonRetryableJobError) {
          this.logger.error(`Job ${name} (${jobId}) rejected: ${error.message}`);
          return;
        }
        this.logger.error(`Job ${name} (${jobId}) attempt ${attempt} failed: ${(error as Error).message}`);
        if (attempt < maxAttempts) await wait(backoff * 2 ** (attempt - 1));
      }
    }
  }

  private runInline(name: string, payload: unknown): EnqueuedJob {
    if (!this.registry.has(name)) throw new Error(`No handler is registered for job ${name}`);
    const id = randomUUID();
    setImmediate(() => {
      void this.runWithRetries(name, payload, id);
    });
    return { id };
  }

  private async publish(name: string, payload: unknown, options: EnqueueOptions): Promise<EnqueuedJob> {
    const response = await this.qstash().publishJSON({
      url: jobUrl(name),
      body: payload,
      retries: this.registry.attemptsFor(name) - 1,
      ...(options.dedupeId ? { deduplicationId: qstashDeduplicationId(options.dedupeId) } : {}),
      ...(options.delaySeconds ? { delay: options.delaySeconds } : {}),
    });
    return { id: response.messageId };
  }

  private qstash(): Client {
    if (!this.client) {
      const token = process.env.QSTASH_TOKEN;
      if (!token) throw new Error('QSTASH_TOKEN is not configured');
      this.client = new Client({ token, ...(process.env.QSTASH_URL ? { baseUrl: process.env.QSTASH_URL } : {}) });
    }
    return this.client;
  }
}
