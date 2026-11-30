import type { ModuleDiscoveryAiResult, SuggestedModuleDraft } from './module-discovery-ai.port';

function extractJsonContent(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/i.exec(trimmed);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export function parseModuleDiscoveryAiPayload(
  raw: string,
  meta: { promptVersion: string; model: string },
): ModuleDiscoveryAiResult {
  let payload: { modules?: unknown };
  try {
    payload = JSON.parse(extractJsonContent(raw)) as { modules?: unknown };
  } catch {
    throw new Error('INVALID_AI_RESPONSE');
  }

  if (!Array.isArray(payload.modules) || payload.modules.length === 0) {
    throw new Error('INVALID_AI_RESPONSE');
  }

  const modules: SuggestedModuleDraft[] = [];
  const seen = new Set<string>();

  for (const item of payload.modules) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    const description = typeof row.description === 'string' ? row.description.trim() : '';
    if (name.length < 3 || description.length < 20) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    modules.push({ name: name.slice(0, 120), description: description.slice(0, 4000) });
  }

  if (modules.length === 0) throw new Error('INVALID_AI_RESPONSE');

  return {
    modules: modules.slice(0, 10),
    promptVersion: meta.promptVersion,
    model: meta.model,
  };
}