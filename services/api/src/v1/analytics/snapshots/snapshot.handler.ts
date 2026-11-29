import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandler } from '../../jobs/job-handler';
import { JOB_NAMES } from '../../jobs/job-names';
import { JobRegistry } from '../../jobs/job-registry.service';
import { SnapshotService } from './snapshot.service';

@Injectable()
export class SnapshotJobHandler implements JobHandler, OnModuleInit {
  readonly name = JOB_NAMES.analyticsSnapshot;

  constructor(
    private readonly registry: JobRegistry,
    private readonly snapshots: SnapshotService,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  async handle() {
    return this.snapshots.runAll();
  }
}
