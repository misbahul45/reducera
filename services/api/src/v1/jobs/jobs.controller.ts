import { Body, Controller, Headers, HttpCode, Logger, Param, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import { NonRetryableJobError, UnknownJobError } from './job-handler';
import { JobRegistry } from './job-registry.service';
import { QStashOnly } from './qstash-signature.guard';

@Controller('internal/jobs')
@QStashOnly()
export class JobsController {
  private readonly logger = new Logger(JobsController.name);

  constructor(private readonly registry: JobRegistry) {}

  @Post(':name')
  @HttpCode(200)
  async run(
    @Param('name') name: string,
    @Body() payload: unknown,
    @Headers('upstash-retried') retried: string | undefined,
    @Headers('upstash-message-id') messageId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.registry.has(name)) return this.rejected(res, `unknown job ${name}`);

    const maxAttempts = this.registry.attemptsFor(name);
    const parsed = Number.parseInt(retried ?? '0', 10);
    const attempt = (Number.isFinite(parsed) && parsed > 0 ? parsed : 0) + 1;

    try {
      await this.registry.run(name, payload, { jobId: messageId ?? `${name}:${Date.now()}`, attempt, maxAttempts });
    } catch (error) {
      if (error instanceof NonRetryableJobError || error instanceof UnknownJobError) {
        this.logger.error(`Job ${name} rejected: ${error.message}`);
        return this.rejected(res, error.message);
      }
      this.logger.error(`Job ${name} failed on attempt ${attempt}: ${(error as Error).message}`);
      throw error;
    }

    return { status: 'done', job: name };
  }

  private rejected(res: Response, reason: string) {
    res.status(489).setHeader('Upstash-NonRetryable-Error', 'true');
    return { status: 'rejected', reason };
  }
}
