import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobHandler } from '../../jobs/job-handler';
import { JOB_NAMES } from '../../jobs/job-names';
import { JobRegistry } from '../../jobs/job-registry.service';
import { ReminderSweep } from './review-reminder';
import { ReviewReminderService } from './review-reminder.service';

@Injectable()
export class ReviewReminderJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.reviewReminders;
  private readonly logger = new Logger(ReviewReminderJobHandler.name);

  constructor(
    private readonly registry: JobRegistry,
    private readonly reminders: ReviewReminderService,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  async handle(): Promise<ReminderSweep> {
    const sweep = await this.reminders.run();
    this.logger.log(`Review reminders: ${JSON.stringify(sweep)}`);
    return sweep;
  }
}
