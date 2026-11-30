export type OverviewReviewFieldKey = 'problem' | 'impact' | 'solution' | 'beneficiaries';

export type OverviewReviewFieldScore = {
  key: OverviewReviewFieldKey;
  score: number;
  feedback: string;
  /** Ilustração de boa resposta no contexto da ideia (v2+). */
  example: string;
};

export type OverviewReviewAiInput = {
  title: string;
  problem: string;
  impact: string;
  solution: string;
  beneficiaries: string;
};

export type OverviewAssistanceMode =
  | 'NEEDS_MORE_DETAIL'
  | 'REALIGN_SUGGESTED'
  | 'EVALUATION_ONLY';

export type SuggestedOverviewDraft = {
  problem: string;
  impact: string;
  solution: string;
  beneficiaries: string;
};

export type OverviewReviewAiResult = {
  /** Nota geral definida pela IA (não recalculada na API). */
  overallScore: number;
  verdict: 'APPROVED' | 'REJECTED';
  fields: OverviewReviewFieldScore[];
  summary: string;
  assistanceMode: OverviewAssistanceMode;
  suggestedOverview: SuggestedOverviewDraft | null;
  promptVersion: string;
  model: string;
};

export const OVERVIEW_REVIEW_AI_PORT = Symbol('OVERVIEW_REVIEW_AI_PORT');

export interface OverviewReviewAiPort {
  evaluate(input: OverviewReviewAiInput): Promise<OverviewReviewAiResult>;
}