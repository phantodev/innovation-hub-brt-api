import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IdeaLifecycleStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import {
  assertCanReadIdea,
  assertOwnerMutate,
  throwIfIdeaMissing,
} from '../requirements/requirements.access';
import type { CreateBusinessRuleDto, UpdateBusinessRuleDto } from './business-rules.dto';
import { mapBusinessRuleToResponse } from './business-rules.mapper';

const IDEA_LOCKED: IdeaLifecycleStatus[] = [
  IdeaLifecycleStatus.PUBLISHED,
  IdeaLifecycleStatus.DELIVERED,
];

@Injectable()
export class BusinessRulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
  ) {}

  async list(user: AuthUser, ideaId: string) {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    const rows = await this.prisma.businessRule.findMany({
      where: { ideaId, deletedAt: null },
      orderBy: [{ code: 'asc' }, { updatedAt: 'desc' }],
    });
    return rows.map(mapBusinessRuleToResponse);
  }

  async findOne(user: AuthUser, ideaId: string, ruleId: string) {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    const row = await this.loadActiveRule(ideaId, ruleId);
    return mapBusinessRuleToResponse(row);
  }

  async create(user: AuthUser, ideaId: string, dto: CreateBusinessRuleDto) {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);

    const description = dto.description.trim();
    if (!description) throw new BadRequestException('VALIDATION_ERROR');

    if (dto.requirementId) {
      await this.assertActiveRequirement(ideaId, dto.requirementId);
    }

    const code = dto.code?.trim() || (await this.nextCode(ideaId, 'RN'));

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.businessRule.create({
          data: {
            ideaId,
            code,
            description,
            requirementId: dto.requirementId ?? null,
          },
        });
        await this.audit.append(
          ideaId,
          user.id,
          'BUSINESS_RULE_CREATED',
          { after: mapBusinessRuleToResponse(created) },
          tx,
        );
        return created;
      });
      return mapBusinessRuleToResponse(row);
    } catch (e: unknown) {
      if (typeof e === 'object' && e && 'code' in e && (e as { code: string }).code === 'P2002') {
        throw new ConflictException('BUSINESS_RULE_CODE_CONFLICT');
      }
      throw e;
    }
  }

  async update(user: AuthUser, ideaId: string, ruleId: string, dto: UpdateBusinessRuleDto) {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const existing = await this.loadActiveRule(ideaId, ruleId);

    const description =
      dto.description !== undefined ? dto.description.trim() : undefined;
    if (description !== undefined && !description) {
      throw new BadRequestException('VALIDATION_ERROR');
    }

    if (dto.requirementId) {
      await this.assertActiveRequirement(ideaId, dto.requirementId);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.businessRule.update({
        where: { id: ruleId },
        data: {
          ...(description !== undefined ? { description } : {}),
          ...(dto.requirementId !== undefined
            ? { requirementId: dto.requirementId || null }
            : {}),
        },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'BUSINESS_RULE_UPDATED',
        {
          before: mapBusinessRuleToResponse(existing),
          after: mapBusinessRuleToResponse(row),
        },
        tx,
      );
      return row;
    });

    return mapBusinessRuleToResponse(updated);
  }

  async softDelete(user: AuthUser, ideaId: string, ruleId: string): Promise<void> {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const existing = await this.prisma.businessRule.findFirst({
      where: { id: ruleId, ideaId },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('BUSINESS_RULE_NOT_FOUND');
    }

    await this.prisma.$transaction(async (tx) => {
      const deletedAt = new Date();
      await tx.businessRule.update({
        where: { id: ruleId },
        data: { deletedAt },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'BUSINESS_RULE_SOFT_DELETED',
        { ruleId, code: existing.code, deletedAt: deletedAt.toISOString() },
        tx,
      );
    });
  }

  private async loadIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    throwIfIdeaMissing(idea);
    return idea;
  }

  private async loadActiveRule(ideaId: string, ruleId: string) {
    const row = await this.prisma.businessRule.findFirst({
      where: { id: ruleId, ideaId, deletedAt: null },
    });
    if (!row) throw new NotFoundException('BUSINESS_RULE_NOT_FOUND');
    return row;
  }

  private async assertActiveRequirement(ideaId: string, requirementId: string) {
    const req = await this.prisma.requirement.findFirst({
      where: { id: requirementId, ideaId, deletedAt: null },
    });
    if (!req) throw new NotFoundException('REQUIREMENT_NOT_FOUND');
  }

  private assertIdeaEditable(status: IdeaLifecycleStatus) {
    if (IDEA_LOCKED.includes(status)) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }
  }

  private async nextCode(ideaId: string, prefix: string): Promise<string> {
    const existing = await this.prisma.businessRule.findMany({
      where: { ideaId, code: { startsWith: `${prefix}-` } },
      select: { code: true },
    });
    const used = new Set(existing.map((r) => r.code));
    let n = 1;
    while (used.has(`${prefix}-${String(n).padStart(3, '0')}`)) n += 1;
    return `${prefix}-${String(n).padStart(3, '0')}`;
  }
}