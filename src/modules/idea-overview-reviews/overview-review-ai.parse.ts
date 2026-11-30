import type {
  OverviewAssistanceMode,
  OverviewReviewAiResult,
  OverviewReviewFieldKey,
  OverviewReviewFieldScore,
  SuggestedOverviewDraft,
} from './overview-review-ai.port';

const FIELD_KEYS: OverviewReviewFieldKey[] = [
  'problem',
  'impact',
  'solution',
  'beneficiaries',
];

export function extractJsonContent(raw: string): string {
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

type RawPayload = {
  assistanceMode?: unknown;
  suggestedOverview?: unknown;
  overallScore?: unknown;
  verdict?: unknown;
  fields?: unknown;
  summary?: unknown;
};

const ASSISTANCE_MODES: OverviewAssistanceMode[] = [
  'NEEDS_MORE_DETAIL',
  'REALIGN_SUGGESTED',
  'EVALUATION_ONLY',
];

const MIN_SUGGESTION_LEN = 12;

function parseAssistanceMode(raw: unknown): OverviewAssistanceMode {
  const value =
    typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (ASSISTANCE_MODES.includes(value as OverviewAssistanceMode)) {
    return value as OverviewAssistanceMode;
  }
  return 'EVALUATION_ONLY';
}

function parseSuggestedOverview(
  raw: unknown,
  mode: OverviewAssistanceMode,
): SuggestedOverviewDraft | null {
  if (mode === 'NEEDS_MORE_DETAIL' || mode === 'EVALUATION_ONLY') {
    return null;
  }
  if (!raw || typeof raw !== 'object') {
    throw new Error('INVALID_AI_RESPONSE');
  }
  const row = raw as Record<string, unknown>;
  const keys: (keyof SuggestedOverviewDraft)[] = [
    'problem',
    'impact',
    'solution',
    'beneficiaries',
  ];
  const out = {} as SuggestedOverviewDraft;
  for (const key of keys) {
    const text = typeof row[key] === 'string' ? row[key].trim() : '';
    if (text.length < MIN_SUGGESTION_LEN) {
      throw new Error('INVALID_AI_RESPONSE');
    }
    out[key] = text;
  }
  return out;
}

function isFieldKey(key: unknown): key is OverviewReviewFieldKey {
  return typeof key === 'string' && FIELD_KEYS.includes(key as OverviewReviewFieldKey);
}

function parseFields(raw: unknown): OverviewReviewFieldScore[] {
  if (!Array.isArray(raw)) {
    throw new Error('INVALID_AI_RESPONSE');
  }
  const byKey = new Map<OverviewReviewFieldKey, OverviewReviewFieldScore>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (!isFieldKey(row.key)) continue;
    const score = Number(row.score);
    const feedback = typeof row.feedback === 'string' ? row.feedback.trim() : '';
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      throw new Error('INVALID_AI_RESPONSE');
    }
    if (!feedback) throw new Error('INVALID_AI_RESPONSE');
    const exampleRaw =
      typeof row.example === 'string' ? row.example.trim() : '';
    if (!exampleRaw) throw new Error('INVALID_AI_RESPONSE');
    byKey.set(row.key, {
      key: row.key,
      score: Math.round(score),
      feedback,
      example: exampleRaw,
    });
  }
  const ordered: OverviewReviewFieldScore[] = [];
  for (const key of FIELD_KEYS) {
    const field = byKey.get(key);
    if (!field) throw new Error('INVALID_AI_RESPONSE');
    ordered.push(field);
  }
  return ordered;
}

export function parseOverviewReviewAiPayload(
  raw: string,
  meta: { promptVersion: string; model: string },
): OverviewReviewAiResult {
  let payload: RawPayload;
  try {
    payload = JSON.parse(extractJsonContent(raw)) as RawPayload;
  } catch {
    throw new Error('INVALID_AI_RESPONSE');
  }

  const overallScore = Number(payload.overallScore);
  if (!Number.isFinite(overallScore) || overallScore < 0 || overallScore > 100) {
    throw new Error('INVALID_AI_RESPONSE');
  }

  const verdictRaw =
    typeof payload.verdict === 'string' ? payload.verdict.trim().toUpperCase() : '';
  const verdict =
    verdictRaw === 'APPROVED' || verdictRaw === 'REJECTED' ? verdictRaw : null;
  if (!verdict) {
    throw new Error('INVALID_AI_RESPONSE');
  }

  const summary = typeof payload.summary === 'string' ? payload.summary.trim() : '';
  if (!summary) throw new Error('INVALID_AI_RESPONSE');

  const fields = parseFields(payload.fields);
  const assistanceMode = parseAssistanceMode(payload.assistanceMode);
  const suggestedOverview = parseSuggestedOverview(
    payload.suggestedOverview,
    assistanceMode,
  );
  if (assistanceMode === 'REALIGN_SUGGESTED' && !suggestedOverview) {
    throw new Error('INVALID_AI_RESPONSE');
  }
  if (assistanceMode !== 'REALIGN_SUGGESTED' && payload.suggestedOverview) {
    const so = payload.suggestedOverview;
    if (so && typeof so === 'object' && Object.keys(so as object).length > 0) {
      throw new Error('INVALID_AI_RESPONSE');
    }
  }

  return {
    overallScore: Math.round(overallScore),
    verdict,
    fields,
    summary,
    assistanceMode,
    suggestedOverview,
    promptVersion: meta.promptVersion,
    model: meta.model,
  };
}