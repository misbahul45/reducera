import { Module } from '@nestjs/common';
import { PrismaModule } from '@/common/config/prisma/prisma.module';
import { LearnerModelModule } from '../learner-model.module';
import { ReviewReminderJobHandler } from './review-reminder.handler';
import { ReviewReminderService } from './review-reminder.service';

@Module({
  imports: [PrismaModule, LearnerModelModule],
  providers: [ReviewReminderService, ReviewReminderJobHandler],
  exports: [ReviewReminderService],
})
export class ReviewReminderModule {}
