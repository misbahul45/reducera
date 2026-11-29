import { Global, Module } from '@nestjs/common';
import { JobRegistry } from './job-registry.service';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { QStashSignatureGuard } from './qstash-signature.guard';

@Global()
@Module({
  controllers: [JobsController],
  providers: [JobRegistry, JobsService, QStashSignatureGuard],
  exports: [JobRegistry, JobsService],
})
export class JobsModule {}
