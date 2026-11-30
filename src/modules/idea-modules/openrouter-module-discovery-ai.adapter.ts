import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  isOpenRouterTlsInsecure,
  normalizeOpenRouterApiKey,
  openRouterFetch,
} from '../idea-overview-reviews/openrouter-http';
import { parseModuleDiscoveryAiPayload } from './module-discovery-ai.parse';
import {
  MODULE_DISCOVERY_PROMPT_VERSION,
  MODULE_DISCOVERY_SYSTEM_PROMPT,
} from './module-discovery-prompt';
import type {
  ModuleDiscoveryAiInput,
  ModuleDiscoveryAiPort,
  ModuleDiscoveryAiResult,
} from './module-discovery-ai.port';

const DEFAULT_MODEL = 'openai/gpt-6-luna';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const TIMEOUT_MS = 90_000;

@Injectable()
export class OpenRouterModuleDiscoveryAiAdapter implements ModuleDiscoveryAiPort {
  private readonly logger = new Logger(OpenRouterModuleDiscoveryAiAdapter.name);

  constructor(private readonly config: ConfigService) {}

  async discover(input: ModuleDiscoveryAiInput): Promise<ModuleDiscoveryAiResult> {
    const apiKey = normalizeOpenRouterApiKey(
      this.config.get<string>('OPENROUTER_API_KEY'),
    );
    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY_MISSING');
    }

    const tlsInsecure = isOpenRouterTlsInsecure(this.config);
    const model =
      this.config.get<string>('OPENROUTER_MODEL')?.trim() || DEFAULT_MODEL;
    const referer =
      this.config.get<string>('APP_PUBLIC_URL')?.trim() || 'http://localhost:3000';

    const userPayload = JSON.stringify(input);
    const body = {
      model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: MODULE_DISCOVERY_SYSTEM_PROMPT },
        { role: 'user', content: userPayload },
      ],
    };

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': referer,
      'X-Title': 'Innovation Hub BRT - ERALDINHO modules',
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
      response = await openRouterFetch(
        OPENROUTER_URL,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        },
        { tlsInsecure },
      );
    } catch (err) {
      this.logger.warn(`OpenRouter module discovery failed: ${String(err)}`);
      throw new Error('OPENROUTER_REQUEST_FAILED');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new Error('OPENROUTER_HTTP_ERROR');
    }

    type ChatCompletion = { choices?: { message?: { content?: string | null } }[] };
    const data = (await response.json()) as ChatCompletion;
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('OPENROUTER_EMPTY_CONTENT');
    }

    try {
      return parseModuleDiscoveryAiPayload(content, {
        promptVersion: MODULE_DISCOVERY_PROMPT_VERSION,
        model,
      });
    } catch (err) {
      this.logger.warn(`Module discovery parse failed: ${String(err)}`);
      throw new Error('INVALID_AI_RESPONSE');
    }
  }
}