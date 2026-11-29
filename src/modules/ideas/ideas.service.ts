import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IdeaLifecycleStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from './ideas-audit.service';
import type { CreateIdeaDto, ListIdeasQueryDto, UpdateIdeaDto } from './ideas.dto';
import { mapIdeaToResponse, type IdeaWithDepartment } from './ideas.mapper';

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

const NON_DELETABLE: IdeaLifecycleStatus[] = [
  IdeaLifecycleStatus.PUBLISHED,
  IdeaLifecycleStatus.DELIVERED,
];

function optionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

@Injectable()
export class IdeasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
  ) {}

  async list(user: AuthUser, query: ListIdeasQueryDto) {
    const rawQ = query.q?.trim();
    const q = rawQ?.toLowerCase();
    const rows = await this.prisma.idea.findMany({
      where: {
        submitterUserId: user.id,
        deletedAt: null,
        ...(query.status ? { status: query.status } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                ...(rawQ && isUuid(rawQ) ? [{ id: rawQ }] : []),
              ],
            }
          : {}),
      },
      include: { department: { select: { name: true } } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(mapIdeaToResponse);
  }

  async create(user: AuthUser, dto: CreateIdeaDto) {
    const idea = await this.prisma.$transaction(async (tx) => {
      const created = await tx.idea.create({
        data: {
          title: dto.title.trim(),
          problem: dto.problem.trim(),
          impact: dto.impact.trim(),
          solution: optionalText(dto.solution),
          beneficiaries: optionalText(dto.beneficiaries),
          status: IdeaLifecycleStatus.DRAFT,
          departmentId: user.departmentId,
          submitterUserId: user.id,
        },
        include: { department: { select: { name: true } } },
      });
      await this.audit.append(
        created.id,
        user.id,
        'IDEA_CREATED',
        { after: mapIdeaToResponse(created) },
        tx,
      );
      return created;
    });
    return mapIdeaToResponse(idea);
  }

  async findOne(user: AuthUser, id: string) {
    const idea = await this.loadActive(id);
    this.assertOwner(user, idea);
    return mapIdeaToResponse(idea);
  }

  async update(user: AuthUser, id: string, dto: UpdateIdeaDto) {
    const existing = await this.loadActive(id);
    this.assertOwner(user, existing);
    if (existing.status !== IdeaLifecycleStatus.DRAFT) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }

    const idea = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.idea.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.problem !== undefined ? { problem: dto.problem.trim() } : {}),
          ...(dto.impact !== undefined ? { impact: dto.impact.trim() } : {}),
          ...(dto.solution !== undefined
            ? { solution: optionalText(dto.solution) }
            : {}),
          ...(dto.beneficiaries !== undefined
            ? { beneficiaries: optionalText(dto.beneficiaries) }
            : {}),
        },
        include: { department: { select: { name: true } } },
      });
      await this.audit.append(
        id,
        user.id,
        'IDEA_UPDATED',
        {
          before: mapIdeaToResponse(existing),
          after: mapIdeaToResponse(updated),
        },
        tx,
      );
      return updated;
    });
    return mapIdeaToResponse(idea);
  }

  async softDelete(user: AuthUser, id: string): Promise<void> {
    const idea = await this.prisma.idea.findUnique({
      where: { id },
      include: { department: { select: { name: true } } },
    });
    if (!idea || idea.deletedAt) {
      if (idea?.deletedAt) {
        throw new ConflictException('IDEA_ALREADY_DELETED');
      }
      throw new NotFoundException('IDEA_NOT_FOUND');
    }
    this.assertOwner(user, idea);
    if (NON_DELETABLE.includes(idea.status)) {
      throw new ConflictException('IDEA_NOT_DELETABLE');
    }

    await this.prisma.$transaction(async (tx) => {
      const deletedAt = new Date();
      await tx.idea.update({
        where: { id },
        data: { deletedAt },
      });
      await this.audit.append(
        id,
        user.id,
        'IDEA_SOFT_DELETED',
        {
          before: mapIdeaToResponse(idea),
          deletedAt: deletedAt.toISOString(),
        },
        tx,
      );
    });
  }

  private async loadActive(id: string): Promise<IdeaWithDepartment> {
    const idea = await this.prisma.idea.findUnique({
      where: { id },
      include: { department: { select: { name: true } } },
    });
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