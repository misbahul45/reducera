import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobContext, JobHandler } from '../jobs/job-handler';
import { JOB_NAMES } from '../jobs/job-names';
import { JobRegistry } from '../jobs/job-registry.service';
import { CanarySweep, PromptRegistryService } from './prompt-registry.service';

@Injectable()
export class PromptEvaluationJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.promptEvaluation;
  private readonly logger = new Logger(PromptEvaluationJobHandler.name);

  constructor(
    private readonly jobs: JobRegistry,
    private readonly registry: PromptRegistryService,
  ) {}

  onModuleInit() {
    this.jobs.register(this);
  }

  async handle(_payload: unknown, context: JobContext): Promise<CanarySweep> {
    const sweep = await this.registry.evaluateRunningCanaries(`prompt-evaluation:${context.jobId}`);
    for (const failure of sweep.failed) {
      this.logger.warn(`Canary ${failure.label} could not be evaluated: ${failure.message}`);
    }
    if (sweep.rolledBack.length > 0) this.logger.warn(`Canaries rolled back: ${sweep.rolledBack.join(', ')}`);
    if (sweep.validated.length > 0) this.logger.log(`Canaries waiting for approval: ${sweep.validated.join(', ')}`);
    return sweep;
  }
}
