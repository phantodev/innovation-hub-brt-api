import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  isOpenRouterTlsInsecure,
  normalizeOpenRouterApiKey,
  openRouterFetch,
} from './openrouter-http';
import {
  OVERVIEW_REVIEW_PROMPT_VERSION,
  OVERVIEW_REVIEW_SYSTEM_PROMPT,
} from './overview-review-prompt';
import { parseOverviewReviewAiPayload } from './overview-review-ai.parse';
import type {
  OverviewReviewAiInput,
  OverviewReviewAiPort,
  OverviewReviewAiResult,
} from './overview-review-ai.port';

const DEFAULT_MODEL = 'openai/gpt-6-luna';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const TIMEOUT_MS = 60_000;

@Injectable()
export class OpenRouterOverviewReviewAiAdapter implements OverviewReviewAiPort {
  private readonly logger = new Logger(OpenRouterOverviewReviewAiAdapter.name);

  constructor(private readonly config: ConfigService) {}

  async evaluate(input: OverviewReviewAiInput): Promise<OverviewReviewAiResult> {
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

    const userPayload = JSON.stringify({
      title: input.title,
      problem: input.problem,
      impact: input.impact,
      solution: input.solution,
      beneficiaries: input.beneficiaries,
    });

    const buildBody = (withJsonFormat: boolean): Record<string, unknown> => ({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: OVERVIEW_REVIEW_SYSTEM_PROMPT },
        { role: 'user', content: userPayload },
      ],
      ...(withJsonFormat ? { response_format: { type: 'json_object' } } : {}),
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': referer,
      'X-Title': 'Innovation Hub BRT - ERALDINHO',
    };

    let response: Response;
    try {
      response = await this.postCompletion(
        buildBody(true),
        headers,
        controller.signal,
        tlsInsecure,
      );
      if (response.status === 400 || response.status === 422) {
        const errText = await response.text().catch(() => '');
        if (/response_format|json_object/i.test(errText)) {
          this.logger.warn('OpenRouter: retrying without response_format');
          response = await this.postCompletion(
            buildBody(false),
            headers,
            controller.signal,
            tlsInsecure,
          );
        }
      }
    } catch (err) {
      const cause =
        err instanceof Error && 'cause' in err && err.cause instanceof Error
          ? err.cause.message
          : String(err);
      this.logger.warn(`OpenRouter request failed: ${cause}`);
      if (/SELF_SIGNED_CERT|certificate/i.test(cause)) {
        throw new Error('OPENROUTER_TLS_ERROR');
      }
      throw new Error('OPENROUTER_REQUEST_FAILED');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      this.logger.warn(
        `OpenRouter HTTP ${response.status}: ${errText.slice(0, 500)}`,
      );
      if (response.status === 401) {
        throw new Error('OPENROUTER_UNAUTHORIZED');
      }
      throw new Error('OPENROUTER_HTTP_ERROR');
    }

    type ChatCompletion = {
      choices?: { message?: { content?: string | null } }[];
    };

    let data: ChatCompletion;
    try {
      data = (await response.json()) as ChatCompletion;
    } catch {
      throw new Error('OPENROUTER_INVALID_JSON');
    }

    const message = data.choices?.[0]?.message as
      | { content?: string | null; refusal?: string | null }
      | undefined;
  const content = message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      const refusal = message?.refusal;
      this.logger.warn(
        `OpenRouter empty content${refusal ? `: refusal ${refusal.slice(0, 200)}` : ''}`,
      );
      throw new Error('OPENROUTER_EMPTY_CONTENT');
    }

    try {
      return parseOverviewReviewAiPayload(content, {
        promptVersion: OVERVIEW_REVIEW_PROMPT_VERSION,
        model,
      });
    } catch (err) {
      this.logger.warn(`OpenRouter parse failed: ${String(err)}`);
      throw new Error('INVALID_AI_RESPONSE');
    }
  }

  private postCompletion(
    body: Record<string, unknown>,
    headers: Record<string, string>,
    signal: AbortSignal,
    tlsInsecure: boolean,
  ): Promise<Response> {
    return openRouterFetch(
      OPENROUTER_URL,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      },
      { tlsInsecure },
    );
  }
}