import type { SuggestedOverviewDraft } from './overview-review-ai.port';

const MIN_SUBSTANCE_CHARS = 28;

export type OverviewTexts = {
  problem: string;
  impact: string;
  solution: string;
  beneficiaries: string;
};

function norm(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

export function looksLikeImpact(text: string): boolean {
  return (
    /\d+\s*(hora|h\/|dias|semana|mês|mes|ocorr)/i.test(text) ||
    /retrabalho|atraso|fechamento|diverg|inconsist/i.test(text)
  );
}

export function looksLikeProblem(text: string): boolean {
  return /planilha|manual|e-mail|arquivo|processo|hoje|unidade|comprovante|fechamento.*manual/i.test(
    text,
  );
}

export function isOverviewTooThin(input: OverviewTexts): boolean {
  const parts = [input.problem, input.impact, input.solution, input.beneficiaries];
  return parts.filter((t) => t.trim().length < MIN_SUBSTANCE_CHARS).length >= 2;
}

/** Troca só problema ↔ impacto; nunca reescreve solução/beneficiários com texto inventado. */
export function proposeOverviewRealign(input: OverviewTexts): {
  assistanceMode: 'REALIGN_SUGGESTED' | 'EVALUATION_ONLY';
  suggestedOverview: SuggestedOverviewDraft | null;
} {
  const problem = input.problem.trim();
  const impact = input.impact.trim();
  const solution = input.solution.trim();
  const beneficiaries = input.beneficiaries.trim();

  const swapNeeded =
    (looksLikeImpact(problem) && looksLikeProblem(impact)) ||
    (looksLikeImpact(problem) && !looksLikeProblem(problem) && looksLikeProblem(impact));

  if (!swapNeeded) {
    return { assistanceMode: 'EVALUATION_ONLY', suggestedOverview: null };
  }

  return {
    assistanceMode: 'REALIGN_SUGGESTED',
    suggestedOverview: {
      problem: impact,
      impact: problem,
      solution,
      beneficiaries,
    },
  };
}

export function suggestedMatchesCurrent(
  draft: SuggestedOverviewDraft,
  current: OverviewTexts,
): boolean {
  return (
    norm(draft.problem) === norm(current.problem) &&
    norm(draft.impact) === norm(current.impact) &&
    norm(draft.solution) === norm(current.solution) &&
    norm(draft.beneficiaries) === norm(current.beneficiaries)
  );
}