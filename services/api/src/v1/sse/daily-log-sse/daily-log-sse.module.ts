import { SseBusModule } from '../sse-bus.service';
import { Module } from '@nestjs/common';
import { DailyLogSseService } from './daily-log-sse.service';
import { DailyLogSseController } from './daily-log-sse.controller';
import { AuthModule } from '@/v1/auth/auth.module';

@Module({
  imports: [AuthModule, SseBusModule],
  providers: [DailyLogSseService],
  controllers:[DailyLogSseController]
})
export class DailyLogSseModule {}
