import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MockOverviewReviewAiAdapter } from './mock-overview-review-ai.adapter';
import { OpenRouterOverviewReviewAiAdapter } from './openrouter-overview-review-ai.adapter';
import { OVERVIEW_REVIEW_AI_PORT } from './overview-review-ai.port';

/** Em testes e sem chave: mock; com OPENROUTER_API_KEY: OpenRouter. */
export const overviewReviewAiProvider: Provider = {
  provide: OVERVIEW_REVIEW_AI_PORT,
  useFactory: (
    config: ConfigService,
    mock: MockOverviewReviewAiAdapter,
    openRouter: OpenRouterOverviewReviewAiAdapter,
  ) => {
    const forceMock = config.get<string>('ERALDINHO_OVERVIEW_AI') === 'mock';
    const isTest = config.get<string>('NODE_ENV') === 'test';
    const apiKey = config.get<string>('OPENROUTER_API_KEY')?.trim();

    if (forceMock || isTest || !apiKey) {
      return mock;
    }
    return openRouter;
  },
  inject: [ConfigService, MockOverviewReviewAiAdapter, OpenRouterOverviewReviewAiAdapter],
};