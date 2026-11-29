import { Module } from '@nestjs/common';
import { PrismaModule } from '@/common/config/prisma/prisma.module';
import { AdminAnalyticsController } from './admin/admin-analytics.controller';
import { CreatorAnalyticsController } from './creator/creator-analytics.controller';
import { EventLogController } from './events/event-log.controller';
import { EventLogService } from './events/event-log.service';
import { SnapshotController } from './snapshots/snapshot.controller';
import { SnapshotService } from './snapshots/snapshot.service';
import { SnapshotJobHandler } from './snapshots/snapshot.handler';

@Module({
  imports: [PrismaModule],
  controllers: [
    CreatorAnalyticsController,
    AdminAnalyticsController,
    EventLogController,
    SnapshotController,
  ],
  providers: [EventLogService, SnapshotService, SnapshotJobHandler],
  exports: [EventLogService, SnapshotService],
})
export class AnalyticsModule {}