import { Agent, fetch as undiciFetch } from 'undici';

let insecureAgent: Agent | undefined;

function insecureDispatcher(): Agent {
  if (!insecureAgent) {
    insecureAgent = new Agent({ connect: { rejectUnauthorized: false } });
  }
  return insecureAgent;
}

import type { ConfigService } from '@nestjs/config';

/** Dev local (proxy SSL): padrão inseguro salvo OPENROUTER_TLS_INSECURE=false. */
export function isOpenRouterTlsInsecure(config: ConfigService): boolean {
  const raw = (config.get<string>('OPENROUTER_TLS_INSECURE') ?? '').trim().toLowerCase();
  if (raw === 'false' || raw === '0' || raw === 'no') return false;
  if (raw === 'true' || raw === '1' || raw === 'yes') return true;
  const nodeEnv = (config.get<string>('NODE_ENV') ?? '').trim();
  return nodeEnv !== 'production';
}

export function normalizeOpenRouterApiKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^sk-or-v1-sk-or-v1-/, 'sk-or-v1-');
}

/** Fetch OpenRouter (undici permite ignorar TLS apenas nesta chamada — dev / proxy corporativo). */
export async function openRouterFetch(
  url: string,
  init: RequestInit,
  opts: { tlsInsecure: boolean },
): Promise<Response> {
  if (!opts.tlsInsecure) {
    return fetch(url, init);
  }
  const undiciInit = {
    ...init,
    dispatcher: insecureDispatcher(),
  } as Parameters<typeof undiciFetch>[1];
  const res = await undiciFetch(url, undiciInit);
  return res as unknown as Response;
}