import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeaOverviewReviewModule } from '../idea-overview-reviews/overview-review.module';
import { IdeasModule } from '../ideas/ideas.module';
import { MockModuleDiscoveryAiAdapter } from './mock-module-discovery-ai.adapter';
import { moduleDiscoveryAiProvider } from './module-discovery-ai.factory';
import { OpenRouterModuleDiscoveryAiAdapter } from './openrouter-module-discovery-ai.adapter';
import { IdeaModulesController } from './idea-modules.controller';
import { IdeaModulesService } from './idea-modules.service';

@Module({
  imports: [AuthModule, IdeasModule, IdeaOverviewReviewModule],
  controllers: [IdeaModulesController],
  providers: [
    IdeaModulesService,
    MockModuleDiscoveryAiAdapter,
    OpenRouterModuleDiscoveryAiAdapter,
    moduleDiscoveryAiProvider,
  ],
})
export class IdeaModulesModule {}