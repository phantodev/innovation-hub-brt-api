import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IdeaLifecycleStatus, RequirementLayer, RequirementStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import {
  assertArchitectOnly,
  assertCanReadIdea,
  assertOwnerMutate,
  throwIfIdeaMissing,
} from './requirements.access';
import type {
  CreateRequirementDto,
  UpdateArchitectObservationsDto,
  UpdateRequirementContentDto,
  UpdateRequirementDto,
} from './requirements.dto';
import { mapRequirementToResponse, mapVersionToResponse } from './requirements.mapper';

const IDEA_LOCKED: IdeaLifecycleStatus[] = [
  IdeaLifecycleStatus.PUBLISHED,
  IdeaLifecycleStatus.DELIVERED,
];

function initialContent(summary: string): string {
  return `DESCRIÇÃO\n\n${summary.trim()}`;
}

@Injectable()
export class RequirementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
  ) {}

  async list(user: AuthUser, ideaId: string) {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    const rows = await this.prisma.requirement.findMany({
      where: { ideaId, deletedAt: null },
      orderBy: [{ code: 'asc' }, { updatedAt: 'desc' }],
      include: { currentVersion: true },
    });
    return rows.map((r) => mapRequirementToResponse(r, r.currentVersion));
  }

  async findOne(user: AuthUser, ideaId: string, requirementId: string) {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    const row = await this.loadActiveRequirement(ideaId, requirementId);
    const version = row.currentVersionId
      ? await this.prisma.requirementVersion.findUnique({
          where: { id: row.currentVersionId },
        })
      : null;
    return mapRequirementToResponse(row, version);
  }

  async create(user: AuthUser, ideaId: string, dto: CreateRequirementDto) {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);

    if (dto.layer === RequirementLayer.TECHNICAL) {
      throw new ForbiddenException('LAYER_NOT_AVAILABLE_V1');
    }

    const title = dto.title.trim();
    const summary = dto.summary.trim();
    if (!title || !summary) throw new BadRequestException('VALIDATION_ERROR');

    await this.assertModuleActive(ideaId, dto.ideaModuleId);

    const code = dto.code?.trim() || (await this.nextCode(ideaId, 'RF'));

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const created = await tx.requirement.create({
          data: {
            ideaId,
            ideaModuleId: dto.ideaModuleId,
            code,
            title,
            summary,
            category: dto.category,
            layer: RequirementLayer.BUSINESS,
            status: dto.status ?? RequirementStatus.IDENTIFIED,
          },
        });

        const version = await tx.requirementVersion.create({
          data: {
            requirementId: created.id,
            version: 1,
            content: initialContent(summary),
            authorUserId: user.id,
          },
        });

        const withVersion = await tx.requirement.update({
          where: { id: created.id },
          data: { currentVersionId: version.id },
          include: { currentVersion: true },
        });

        await this.audit.append(
          ideaId,
          user.id,
          'REQUIREMENT_CREATED',
          { after: mapRequirementToResponse(withVersion, version) },
          tx,
        );

        return withVersion;
      });
      return mapRequirementToResponse(result, result.currentVersion);
    } catch (e: unknown) {
      if (typeof e === 'object' && e && 'code' in e && (e as { code: string }).code === 'P2002') {
        throw new ConflictException('REQUIREMENT_CODE_CONFLICT');
      }
      throw e;
    }
  }

  async updateMetadata(
    user: AuthUser,
    ideaId: string,
    requirementId: string,
    dto: UpdateRequirementDto,
  ) {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const existing = await this.loadActiveRequirement(ideaId, requirementId);

    let title: string | undefined;
    let summary: string | undefined;
    if (dto.title !== undefined) {
      const t = dto.title.trim();
      if (!t) throw new BadRequestException('VALIDATION_ERROR');
      title = t;
    }
    if (dto.summary !== undefined) {
      const s = dto.summary.trim();
      if (!s) throw new BadRequestException('VALIDATION_ERROR');
      summary = s;
    }
    if (dto.ideaModuleId !== undefined) {
      await this.assertModuleActive(ideaId, dto.ideaModuleId);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.requirement.update({
        where: { id: requirementId },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(summary !== undefined ? { summary } : {}),
          ...(dto.ideaModuleId !== undefined ? { ideaModuleId: dto.ideaModuleId } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        include: { currentVersion: true },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'REQUIREMENT_UPDATED',
        {
          before: mapRequirementToResponse(existing, null),
          after: mapRequirementToResponse(row, row.currentVersion),
        },
        tx,
      );
      return row;
    });

    return mapRequirementToResponse(updated, updated.currentVersion);
  }

  async updateContent(
    user: AuthUser,
    ideaId: string,
    requirementId: string,
    dto: UpdateRequirementContentDto,
  ) {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const content = dto.content.trim();
    if (!content) throw new BadRequestException('VALIDATION_ERROR');

    await this.loadActiveRequirement(ideaId, requirementId);

    const result = await this.prisma.$transaction(async (tx) => {
      const latest = await tx.requirementVersion.findFirst({
        where: { requirementId },
        orderBy: { version: 'desc' },
      });
      const nextVersion = (latest?.version ?? 0) + 1;
      const fromVersion = latest?.version ?? 0;

      const version = await tx.requirementVersion.create({
        data: {
          requirementId,
          version: nextVersion,
          content,
          authorUserId: user.id,
        },
      });

      const row = await tx.requirement.update({
        where: { id: requirementId },
        data: { currentVersionId: version.id },
        include: { currentVersion: true },
      });

      await this.audit.append(
        ideaId,
        user.id,
        'REQUIREMENT_CONTENT_VERSIONED',
        {
          requirementId,
          fromVersion,
          toVersion: nextVersion,
          contentPreview: content.slice(0, 200),
        },
        tx,
      );

      return { row, version };
    });

    return mapRequirementToResponse(result.row, result.version);
  }

  async updateObservations(
    user: AuthUser,
    ideaId: string,
    requirementId: string,
    dto: UpdateArchitectObservationsDto,
  ) {
    const idea = await this.loadIdea(ideaId);
    assertArchitectOnly(user);
    assertCanReadIdea(user, idea);
    this.assertIdeaEditable(idea.status);

    await this.loadActiveRequirement(ideaId, requirementId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.requirement.update({
        where: { id: requirementId },
        data: { architectComplement: dto.architectComplement.trim() },
        include: { currentVersion: true },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'REQUIREMENT_ARCHITECT_OBSERVATIONS_UPDATED',
        { requirementId, architectComplement: row.architectComplement },
        tx,
      );
      return row;
    });

    return mapRequirementToResponse(updated, updated.currentVersion);
  }

  async listVersions(user: AuthUser, ideaId: string, requirementId: string) {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    await this.loadActiveRequirement(ideaId, requirementId);
    const rows = await this.prisma.requirementVersion.findMany({
      where: { requirementId },
      orderBy: { version: 'desc' },
    });
    return rows.map(mapVersionToResponse);
  }

  async softDelete(user: AuthUser, ideaId: string, requirementId: string): Promise<void> {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const existing = await this.prisma.requirement.findFirst({
      where: { id: requirementId, ideaId },
    });
    if (!existing) throw new NotFoundException('REQUIREMENT_NOT_FOUND');
    if (existing.deletedAt) throw new NotFoundException('REQUIREMENT_NOT_FOUND');

    await this.prisma.$transaction(async (tx) => {
      const deletedAt = new Date();
      await tx.requirement.update({
        where: { id: requirementId },
        data: { deletedAt },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'REQUIREMENT_SOFT_DELETED',
        { requirementId, code: existing.code, deletedAt: deletedAt.toISOString() },
        tx,
      );
    });
  }

  private async loadIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    throwIfIdeaMissing(idea);
    return idea;
  }

  private async loadActiveRequirement(ideaId: string, requirementId: string) {
    const row = await this.prisma.requirement.findFirst({
      where: { id: requirementId, ideaId, deletedAt: null },
    });
    if (!row) throw new NotFoundException('REQUIREMENT_NOT_FOUND');
    return row;
  }

  private async assertModuleActive(ideaId: string, ideaModuleId: string) {
    const mod = await this.prisma.ideaModule.findFirst({
      where: { id: ideaModuleId, ideaId, deletedAt: null },
    });
    if (!mod) throw new NotFoundException('IDEA_MODULE_NOT_FOUND');
  }

  private assertIdeaEditable(status: IdeaLifecycleStatus) {
    if (IDEA_LOCKED.includes(status)) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }
  }

  private async nextCode(ideaId: string, prefix: string): Promise<string> {
    const existing = await this.prisma.requirement.findMany({
      where: { ideaId, code: { startsWith: `${prefix}-` } },
      select: { code: true },
    });
    const used = new Set(existing.map((r) => r.code));
    let n = 1;
    while (used.has(`${prefix}-${String(n).padStart(3, '0')}`)) n += 1;
    return `${prefix}-${String(n).padStart(3, '0')}`;
  }
}