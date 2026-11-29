import { Injectable, OnModuleInit } from '@nestjs/common';
import { JOBSTATUSTYPE, ResourceType } from '@prisma/client';
import { ResourcesRepo } from '@/v1/material/resources/resources.repo';
import { AiServiceClient, deriveIdempotencyKey } from '@/common/ai-client/ai-service.client';
import { JobContext, JobHandler, asJobError } from '../../jobs/job-handler';
import { JOB_NAMES } from '../../jobs/job-names';
import { JobRegistry } from '../../jobs/job-registry.service';
import { readKnowledgeJob } from '../queue-payloads';

@Injectable()
export class KnowledgeJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.knowledgeEmbed;

  constructor(
    private readonly registry: JobRegistry,
    private readonly ai: AiServiceClient,
    private readonly resourcesRepo: ResourcesRepo,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  async handle(payload: unknown, context: JobContext) {
    const { resourceId, userId } = readKnowledgeJob(payload);
    const traceId = `${this.name}-${context.jobId}`;

    const resource = await this.resourcesRepo.update(resourceId, {
      isEmbedded: false,
      jobStatus: JOBSTATUSTYPE.PROCESSING,
    });

    if (!resource) throw new Error(`Resource ${resourceId} not found`);

    try {
      if (resource.type === ResourceType.TEXT) {
        const path = `/resources/embedding/${encodeURIComponent(resourceId)}`;
        await this.ai.post({
          path,
          actingUserId: userId,
          idempotencyKey: deriveIdempotencyKey([this.name, context.jobId, path, '']),
          traceId,
        });

        return { message: 'Embedding triggered directly for TEXT' };
      }

      const query = { type: resource.type, resource_id: resourceId };
      await this.ai.post({
        path: '/resources/extract',
        query,
        actingUserId: userId,
        idempotencyKey: deriveIdempotencyKey([this.name, context.jobId, '/resources/extract', JSON.stringify(query)]),
        traceId,
      });

      return { message: 'Extraction job triggered' };
    } catch (error) {
      await this.resourcesRepo.update(resourceId, {
        jobStatus: JOBSTATUSTYPE.FAILED,
      });
      throw asJobError(error);
    }
  }
}
