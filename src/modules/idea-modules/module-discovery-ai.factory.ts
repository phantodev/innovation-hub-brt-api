import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MockModuleDiscoveryAiAdapter } from './mock-module-discovery-ai.adapter';
import { OpenRouterModuleDiscoveryAiAdapter } from './openrouter-module-discovery-ai.adapter';
import { MODULE_DISCOVERY_AI_PORT } from './module-discovery-ai.port';

export const moduleDiscoveryAiProvider: Provider = {
  provide: MODULE_DISCOVERY_AI_PORT,
  useFactory: (
    config: ConfigService,
    mock: MockModuleDiscoveryAiAdapter,
    openRouter: OpenRouterModuleDiscoveryAiAdapter,
  ) => {
    const forceMock = config.get<string>('ERALDINHO_MODULE_DISCOVERY_AI') === 'mock';
    const isTest = config.get<string>('NODE_ENV') === 'test';
    const apiKey = config.get<string>('OPENROUTER_API_KEY')?.trim();

    if (forceMock || isTest || !apiKey) {
      return mock;
    }
    return openRouter;
  },
  inject: [ConfigService, MockModuleDiscoveryAiAdapter, OpenRouterModuleDiscoveryAiAdapter],
};