import { forwardRef, Module } from '@nestjs/common';
import { QueueService } from './queue.service';
import { KnowledgeJobHandler } from './queues/knowledge.handler';
import { UserStepJobHandler, UserStepsDispatchHandler } from './queues/user-steps.handler';
import { ResourcesModule } from '../material/resources/resources.module';
import { ChatModule } from '../chat/chat.module';
import { PrismaModule } from '@/common/config/prisma/prisma.module';
import { StepsRepo } from '../curriculum/steps/steps.repo';
import { UserStepsModule } from '../learning/user-steps/user-steps.module';
import { UserStepsSseModule } from '../sse/user-steps-sse/user-steps-sse.module';
import { AiClientModule } from '@/common/ai-client/ai-client.module';

@Module({
  imports: [
    forwardRef(() => ResourcesModule),
    forwardRef(() => ChatModule),
    PrismaModule,
    forwardRef(() => UserStepsModule),
    UserStepsSseModule,
    AiClientModule,
  ],
  providers: [QueueService, KnowledgeJobHandler, UserStepsDispatchHandler, UserStepJobHandler, StepsRepo],
  exports: [QueueService],
})
export class QueueModule {}
