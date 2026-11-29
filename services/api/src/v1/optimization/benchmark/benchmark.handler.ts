import { Injectable, OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import { JobContext, JobHandler } from '../../jobs/job-handler';
import { JOB_NAMES } from '../../jobs/job-names';
import { JobRegistry } from '../../jobs/job-registry.service';
import { BenchmarkService } from './benchmark.service';

const BenchmarkJobSchema = z.object({ runId: z.string().min(1) });

@Injectable()
export class PromptBenchmarkJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.promptBenchmark;
  readonly attempts = 1;

  constructor(
    private readonly registry: JobRegistry,
    private readonly benchmarks: BenchmarkService,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  async handle(payload: unknown, context: JobContext): Promise<void> {
    const { runId } = BenchmarkJobSchema.parse(payload);
    await this.benchmarks.execute(runId, `prompt-benchmark:${context.jobId}`);
  }
}
