import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { MockOverviewReviewAiAdapter } from './mock-overview-review-ai.adapter';
import { OpenRouterOverviewReviewAiAdapter } from './openrouter-overview-review-ai.adapter';
import { overviewReviewAiProvider } from './overview-review-ai.factory';
import { IdeaOverviewReviewController } from './overview-review.controller';
import { IdeaOverviewReviewService } from './overview-review.service';

@Module({
  imports: [AuthModule, IdeasModule],
  controllers: [IdeaOverviewReviewController],
  providers: [
    IdeaOverviewReviewService,
    MockOverviewReviewAiAdapter,
    OpenRouterOverviewReviewAiAdapter,
    overviewReviewAiProvider,
  ],
  exports: [IdeaOverviewReviewService],
})
export class IdeaOverviewReviewModule {}