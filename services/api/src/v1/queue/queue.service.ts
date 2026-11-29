import { Injectable } from "@nestjs/common";
import { JOB_NAMES } from "../jobs/job-names";
import { JobsService } from "../jobs/jobs.service";
import {
  KnowledgeJob,
  KnowledgeJobSchema,
  UserStepsJob,
  UserStepsJobSchema,
} from "./queue-payloads";

@Injectable()
export class QueueService {
  constructor(private readonly jobs: JobsService) {}

  async addKnowledgeJob(data: KnowledgeJob) {
    await this.jobs.enqueue(JOB_NAMES.knowledgeEmbed, KnowledgeJobSchema.parse(data));
  }

  async addUserStepsJob(data: UserStepsJob) {
    await this.jobs.enqueue(JOB_NAMES.userStepsGenerate, UserStepsJobSchema.parse(data));
  }
}
