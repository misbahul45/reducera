import { Module } from '@nestjs/common';
import { AiClientModule } from '@/common/ai-client/ai-client.module';
import { PrismaModule } from '@/common/config/prisma/prisma.module';
import { AdminOptimizationController } from './admin-optimization.controller';
import { BenchmarkService } from './benchmark/benchmark.service';
import { PromptBenchmarkJobHandler } from './benchmark/benchmark.handler';
import { PromptEvaluationJobHandler } from './prompt-evaluation.handler';
import { PromptEvidenceService } from './prompt-evidence';
import { PromptMetricsService } from './prompt-metrics.service';
import { PromptProposalService } from './prompt-proposal.service';
import { PromptRegistryService } from './prompt-registry.service';

@Module({
  imports: [PrismaModule, AiClientModule],
  controllers: [AdminOptimizationController],
  providers: [
    PromptRegistryService,
    PromptMetricsService,
    PromptEvidenceService,
    PromptProposalService,
    PromptEvaluationJobHandler,
    BenchmarkService,
    PromptBenchmarkJobHandler,
  ],
  exports: [PromptRegistryService],
})
export class OptimizationModule {}
