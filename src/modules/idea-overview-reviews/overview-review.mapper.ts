import type { IdeaOverviewReview } from '@prisma/client';

import { suggestedMatchesCurrent, type OverviewTexts } from './overview-realign.helper';
import type { IdeaOverviewReviewDto, SuggestedOverviewDto } from './overview-review.dto';

function parseSuggestedDto(raw: unknown): SuggestedOverviewDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const problem = typeof row.problem === 'string' ? row.problem.trim() : '';
  const impact = typeof row.impact === 'string' ? row.impact.trim() : '';
  const solution = typeof row.solution === 'string' ? row.solution.trim() : '';
  const beneficiaries =
    typeof row.beneficiaries === 'string' ? row.beneficiaries.trim() : '';
  if (!problem || !impact || !solution || !beneficiaries) return null;
  return { problem, impact, solution, beneficiaries };
}

export function mapOverviewReviewRow(
  row: IdeaOverviewReview,
  opts: {
    currentFingerprint: string;
    minScore: number;
    overviewTexts?: OverviewTexts;
  },
): IdeaOverviewReviewDto {
  const isStale = row.overviewFingerprint !== opts.currentFingerprint;
  const isApprovedForModules =
    !isStale &&
    row.verdict === 'APPROVED' &&
    row.overallScore >= opts.minScore;

  const suggestedOverview = parseSuggestedDto(row.suggestedOverview);
  const canApplySuggestedOverview =
    !isStale &&
    row.assistanceMode === 'REALIGN_SUGGESTED' &&
    suggestedOverview != null &&
    opts.overviewTexts != null &&
    !suggestedMatchesCurrent(suggestedOverview, opts.overviewTexts);

  return {
    id: row.id,
    ideaId: row.ideaId,
    overallScore: row.overallScore,
    verdict: row.verdict,
    fields: row.fields as unknown as IdeaOverviewReviewDto['fields'],
    summary: row.summary,
    assistanceMode: row.assistanceMode,
    suggestedOverview,
    canApplySuggestedOverview,
    overviewFingerprint: row.overviewFingerprint,
    evaluatedAt: row.createdAt.toISOString(),
    modelLabel: row.model,
    isStale,
    isApprovedForModules,
  };
}