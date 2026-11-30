import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IdeaLifecycleStatus, IdeaModuleStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import { IdeaOverviewReviewService } from '../idea-overview-reviews/overview-review.service';
import type { CreateIdeaModuleDto, UpdateIdeaModuleDto } from './idea-modules.dto';
import { mapIdeaModuleToResponse } from './idea-modules.mapper';

const IDEA_NOT_EDITABLE_STATUSES: IdeaLifecycleStatus[] = [
  IdeaLifecycleStatus.PUBLISHED,
  IdeaLifecycleStatus.DELIVERED,
];

@Injectable()
export class IdeaModulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
    private readonly overviewReviews: IdeaOverviewReviewService,
  ) {}

  async list(user: AuthUser, ideaId: string) {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    const rows = await this.prisma.ideaModule.findMany({
      where: { ideaId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(mapIdeaModuleToResponse);
  }

  async findOne(user: AuthUser, ideaId: string, moduleId: string) {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    const row = await this.loadActiveModule(ideaId, moduleId);
    return mapIdeaModuleToResponse(row);
  }

  async create(user: AuthUser, ideaId: string, dto: CreateIdeaModuleDto) {
    const name = dto.name.trim();
    const description = dto.description.trim();
    if (!name || !description) {
      throw new BadRequestException('VALIDATION_ERROR');
    }

    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    await this.overviewReviews.assertApprovedForModuleMutations(idea);

    const status = dto.status ?? IdeaModuleStatus.IN_DISCOVERY;

    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ideaModule.create({
        data: {
          ideaId,
          name,
          description,
          status,
        },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_MODULE_CREATED',
        { after: mapIdeaModuleToResponse(created) },
        tx,
      );
      return created;
    });

    return mapIdeaModuleToResponse(row);
  }

  async update(
    user: AuthUser,
    ideaId: string,
    moduleId: string,
    dto: UpdateIdeaModuleDto,
  ) {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    if (IDEA_NOT_EDITABLE_STATUSES.includes(idea.status)) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }
    await this.overviewReviews.assertApprovedForModuleMutations(idea);

    const existing = await this.loadActiveModule(ideaId, moduleId);

    const data: {
      name?: string;
      description?: string;
      status?: IdeaModuleStatus;
    } = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('VALIDATION_ERROR');
      data.name = name;
    }
    if (dto.description !== undefined) {
      const description = dto.description.trim();
      if (!description) throw new BadRequestException('VALIDATION_ERROR');
      data.description = description;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
    }

    if (Object.keys(data).length === 0) {
      return mapIdeaModuleToResponse(existing);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.ideaModule.update({
        where: { id: moduleId },
        data,
      });
      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_MODULE_UPDATED',
        {
          before: mapIdeaModuleToResponse(existing),
          after: mapIdeaModuleToResponse(row),
        },
        tx,
      );
      return row;
    });

    return mapIdeaModuleToResponse(updated);
  }

  async softDelete(
    user: AuthUser,
    ideaId: string,
    moduleId: string,
  ): Promise<{ cascadedRequirementsCount: number }> {
    const idea = await this.loadActiveIdea(ideaId);
    this.assertOwner(user, idea);
    if (IDEA_NOT_EDITABLE_STATUSES.includes(idea.status)) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }
    await this.overviewReviews.assertApprovedForModuleMutations(idea);

    const existing = await this.prisma.ideaModule.findFirst({
      where: { id: moduleId, ideaId },
    });
    if (!existing) {
      throw new NotFoundException('IDEA_MODULE_NOT_FOUND');
    }
    if (existing.deletedAt) {
      throw new ConflictException('IDEA_MODULE_ALREADY_DELETED');
    }

    const activeRequirements = await this.prisma.requirement.findMany({
      where: { ideaModuleId: moduleId, ideaId, deletedAt: null },
      select: { id: true },
    });
    const cascadedRequirementsCount = activeRequirements.length;

    await this.prisma.$transaction(async (tx) => {
      const deletedAt = new Date();
      if (cascadedRequirementsCount > 0) {
        await tx.requirement.updateMany({
          where: { id: { in: activeRequirements.map((r) => r.id) } },
          data: { deletedAt },
        });
      }
      await tx.ideaModule.update({
        where: { id: moduleId },
        data: { deletedAt },
      });
      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_MODULE_SOFT_DELETED',
        {
          moduleId,
          name: existing.name,
          deletedAt: deletedAt.toISOString(),
          cascadedRequirementsCount,
        },
        tx,
      );
    });

    return { cascadedRequirementsCount };
  }

  private async loadActiveIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    if (!idea || idea.deletedAt) {
      throw new NotFoundException('IDEA_NOT_FOUND');
    }
    return idea;
  }

  private async loadActiveModule(ideaId: string, moduleId: string) {
    const row = await this.prisma.ideaModule.findFirst({
      where: { id: moduleId, ideaId, deletedAt: null },
    });
    if (!row) {
      throw new NotFoundException('IDEA_MODULE_NOT_FOUND');
    }
    return row;
  }

  private assertOwner(user: AuthUser, idea: { submitterUserId: string }): void {
    if (idea.submitterUserId !== user.id) {
      throw new ForbiddenException('FORBIDDEN');
    }
  }
}