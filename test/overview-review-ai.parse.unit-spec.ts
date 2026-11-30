import { describe, expect, it } from 'vitest';

import { parseOverviewReviewAiPayload } from '../src/modules/idea-overview-reviews/overview-review-ai.parse';

describe('overview-review-ai.parse (unit)', () => {
  const meta = { promptVersion: 'overview-review-v4', model: 'test-model' };

  const valid = {
    assistanceMode: 'EVALUATION_ONLY',
    suggestedOverview: null,
    overallScore: 88,
    verdict: 'REJECTED',
    fields: [
      {
        key: 'problem',
        score: 90,
        feedback: 'Ok problema.',
        example: 'Exemplo de problema bem descrito.',
      },
      {
        key: 'impact',
        score: 70,
        feedback: 'Detalhe impacto.',
        example: 'Exemplo de impacto mensurável.',
      },
      {
        key: 'solution',
        score: 85,
        feedback: 'Solução clara.',
        example: 'Exemplo de solução concreta.',
      },
      {
        key: 'beneficiaries',
        score: 80,
        feedback: 'Beneficiários ok.',
        example: 'Exemplo de beneficiários por papel.',
      },
    ],
    summary: 'Ainda abaixo de 90.',
  };

  it('parses_valid_json', () => {
    const result = parseOverviewReviewAiPayload(JSON.stringify(valid), meta);
    expect(result.overallScore).toBe(88);
    expect(result.verdict).toBe('REJECTED');
    expect(result.fields).toHaveLength(4);
    expect(result.model).toBe('test-model');
  });

  it('parses_fenced_json', () => {
    const result = parseOverviewReviewAiPayload(
      '```json\n' + JSON.stringify(valid) + '\n```',
      meta,
    );
    expect(result.overallScore).toBe(88);
  });

  it('rejects_missing_field', () => {
    const bad = { ...valid, fields: valid.fields.slice(0, 3) };
    expect(() => parseOverviewReviewAiPayload(JSON.stringify(bad), meta)).toThrow();
  });
});