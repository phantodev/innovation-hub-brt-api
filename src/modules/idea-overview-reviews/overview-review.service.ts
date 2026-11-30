import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EraldinhoOverviewAssistanceMode,
  EraldinhoOverviewVerdict,
  IdeaLifecycleStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import { fingerprintFromIdea } from './overview-fingerprint';
import {
  OVERVIEW_REVIEW_AI_PORT,
  type OverviewReviewAiPort,
} from './overview-review-ai.port';
import type {
  IdeaOverviewReviewDto,
  IdeaOverviewReviewLatestDto,
} from './overview-review.dto';
import type { SuggestedOverviewDraft } from './overview-review-ai.port';
import {
  isOverviewTooThin,
  proposeOverviewRealign,
  type OverviewTexts,
} from './overview-realign.helper';
import { mapOverviewReviewRow } from './overview-review.mapper';

@Injectable()
export class IdeaOverviewReviewService {
  private readonly logger = new Logger(IdeaOverviewReviewService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
    private readonly config: ConfigService,
    @Inject(OVERVIEW_REVIEW_AI_PORT) private readonly ai: OverviewReviewAiPort,
  ) {}

  private minScore(): number {
    return this.config.get<number>('ERALDINHO_OVERVIEW_MIN_SCORE') ?? 90;
  }

  async getLatest(user: AuthUser, ideaId: string): Promise<IdeaOverviewReviewLatestDto> {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);

    const fingerprint = fingerprintFromIdea(idea);
    const latest = await this.prisma.ideaOverviewReview.findFirst({
      where: { ideaId },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest) {
      return { review: null, isStale: false, isApprovedForModules: false };
    }

    const review = mapOverviewReviewRow(latest, {
      currentFingerprint: fingerprint,
      minScore: this.minScore(),
      overviewTexts: this.overviewTextsFromIdea(idea),
    });
    return {
      review,
      isStale: review.isStale,
      isApprovedForModules: review.isApprovedForModules,
    };
  }

  async createReview(user: AuthUser, ideaId: string): Promise<IdeaOverviewReviewDto> {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);

    const fingerprint = fingerprintFromIdea(idea);

    let aiResult;
    try {
      aiResult = await this.ai.evaluate({
        title: idea.title,
        problem: idea.problem,
        impact: idea.impact,
        solution: idea.solution ?? '',
        beneficiaries: idea.beneficiaries ?? '',
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      this.logger.warn(`ERALDINHO evaluate failed: ${reason}`);
      const isDev =
        (this.config.get<string>('NODE_ENV') ?? '').trim() !== 'production';
      throw new ServiceUnavailableException(
        isDev ? { message: 'ERALDINHO_UNAVAILABLE', code: reason } : 'ERALDINHO_UNAVAILABLE',
      );
    }

    const verdict =
      aiResult.verdict === 'APPROVED'
        ? EraldinhoOverviewVerdict.APPROVED
        : EraldinhoOverviewVerdict.REJECTED;

    const texts = this.overviewTextsFromIdea(idea);
    const assistance = this.resolveAssistance(texts, aiResult.assistanceMode);

    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ideaOverviewReview.create({
        data: {
          ideaId,
          overallScore: aiResult.overallScore,
          verdict,
          fields: aiResult.fields,
          summary: aiResult.summary,
          assistanceMode: assistance.mode,
          suggestedOverview: assistance.suggestedOverview
            ? (assistance.suggestedOverview as unknown as Prisma.InputJsonValue)
            : undefined,
          overviewFingerprint: fingerprint,
          promptVersion: aiResult.promptVersion,
          model: aiResult.model,
          createdById: user.id,
        },
      });

      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_OVERVIEW_REVIEWED',
        {
          reviewId: created.id,
          overallScore: created.overallScore,
          verdict: created.verdict,
        },
        tx,
      );

      return created;
    });

    return mapOverviewReviewRow(row, {
      currentFingerprint: fingerprint,
      minScore: this.minScore(),
      overviewTexts: texts,
    });
  }

  async applySuggestedOverview(
    user: AuthUser,
    ideaId: string,
  ): Promise<IdeaOverviewReviewLatestDto> {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    if (idea.status !== IdeaLifecycleStatus.DRAFT) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }

    const fingerprint = fingerprintFromIdea(idea);
    const latest = await this.prisma.ideaOverviewReview.findFirst({
      where: { ideaId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) {
      throw new NotFoundException('OVERVIEW_REVIEW_NOT_FOUND');
    }
    if (latest.overviewFingerprint !== fingerprint) {
      throw new ConflictException('OVERVIEW_REVIEW_STALE');
    }
    if (latest.assistanceMode !== EraldinhoOverviewAssistanceMode.REALIGN_SUGGESTED) {
      throw new ConflictException('OVERVIEW_SUGGESTION_NOT_AVAILABLE');
    }
    const draft = this.readSuggestedOverview(latest.suggestedOverview);
    if (!draft) {
      throw new ConflictException('OVERVIEW_SUGGESTION_NOT_AVAILABLE');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.idea.update({
        where: { id: ideaId },
        data: {
          problem: draft.problem,
          impact: draft.impact,
          solution: draft.solution,
          beneficiaries: draft.beneficiaries,
        },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_OVERVIEW_SUGGESTION_APPLIED',
        { reviewId: latest.id, assistanceMode: latest.assistanceMode },
        tx,
      );
      await tx.ideaOverviewReview.update({
        where: { id: latest.id },
        data: {
          assistanceMode: EraldinhoOverviewAssistanceMode.EVALUATION_ONLY,
          suggestedOverview: Prisma.DbNull,
        },
      });
    });

    return this.getLatest(user, ideaId);
  }

  private overviewTextsFromIdea(idea: {
    problem: string;
    impact: string;
    solution: string | null;
    beneficiaries: string | null;
  }): OverviewTexts {
    return {
      problem: idea.problem,
      impact: idea.impact,
      solution: idea.solution ?? '',
      beneficiaries: idea.beneficiaries ?? '',
    };
  }

  private resolveAssistance(
    texts: OverviewTexts,
    aiMode: string,
  ): {
    mode: EraldinhoOverviewAssistanceMode;
    suggestedOverview: SuggestedOverviewDraft | null;
  } {
    if (isOverviewTooThin(texts)) {
      return {
        mode: EraldinhoOverviewAssistanceMode.NEEDS_MORE_DETAIL,
        suggestedOverview: null,
      };
    }
    const proposed = proposeOverviewRealign(texts);
    if (proposed.assistanceMode === 'REALIGN_SUGGESTED' && proposed.suggestedOverview) {
      return {
        mode: EraldinhoOverviewAssistanceMode.REALIGN_SUGGESTED,
        suggestedOverview: proposed.suggestedOverview,
      };
    }
    if (aiMode === 'NEEDS_MORE_DETAIL') {
      return {
        mode: EraldinhoOverviewAssistanceMode.NEEDS_MORE_DETAIL,
        suggestedOverview: null,
      };
    }
    return {
      mode: EraldinhoOverviewAssistanceMode.EVALUATION_ONLY,
      suggestedOverview: null,
    };
  }

  private readSuggestedOverview(raw: unknown): SuggestedOverviewDraft | null {
    if (!raw || typeof raw !== 'object') return null;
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
      if (text.length < 12) return null;
      out[key] = text;
    }
    return out;
  }

  async assertApprovedForModuleMutations(idea: {
    id: string;
    problem: string;
    impact: string;
    solution: string | null;
    beneficiaries: string | null;
  }): Promise<void> {
    const fingerprint = fingerprintFromIdea(idea);
    const latest = await this.prisma.ideaOverviewReview.findFirst({
      where: { ideaId: idea.id },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest) {
      throw new ConflictException('OVERVIEW_NOT_APPROVED');
    }
    if (latest.overviewFingerprint !== fingerprint) {
      throw new ConflictException('OVERVIEW_NOT_APPROVED');
    }
    if (latest.verdict !== EraldinhoOverviewVerdict.APPROVED) {
      throw new ConflictException('OVERVIEW_NOT_APPROVED');
    }
    if (latest.overallScore < this.minScore()) {
      throw new ConflictException('OVERVIEW_NOT_APPROVED');
    }
  }

  private async loadActiveIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    if (!idea || idea.deletedAt) {
      throw new NotFoundException('IDEA_NOT_FOUND');
    }
    return idea;
  }

  private assertOwner(user: AuthUser, idea: { submitterUserId: string }): void {
    if (idea.submitterUserId !== user.id) {
      throw new ForbiddenException('FORBIDDEN');
    }
  }
}