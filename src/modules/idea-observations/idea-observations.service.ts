import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ObservationApprovalLevel,
  ObservationSlotStatus,
  ObservationStatus,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import { throwIfIdeaMissing } from '../requirements/requirements.access';
import {
  assertCanCreateObservation,
  assertCanReadObservations,
  userMatchesSlot,
} from './idea-observations.access';
import type { CreateIdeaObservationDto } from './idea-observations.dto';
import {
  inferStoredApprovalLevel,
  resolveCreateProfiles,
} from './idea-observations.levels';
import { mapObservationToResponse } from './idea-observations.mapper';

const observationInclude = {
  approvalSlots: {
    orderBy: { requiredProfile: 'asc' as const },
    include: { actor: { select: { name: true } } },
  },
};

@Injectable()
export class IdeaObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
  ) {}

  async list(user: AuthUser, ideaId: string) {
    const idea = await this.loadActiveIdea(ideaId);
    assertCanReadObservations(user, idea);
    const rows = await this.prisma.ideaObservation.findMany({
      where: { ideaId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: observationInclude,
    });
    return rows.map(mapObservationToResponse);
  }

  async create(user: AuthUser, ideaId: string, dto: CreateIdeaObservationDto) {
    const title = dto.title.trim();
    const description = dto.description.trim();
    if (!title || !description) {
      throw new BadRequestException('VALIDATION_ERROR');
    }

    const idea = await this.loadActiveIdea(ideaId);
    assertCanCreateObservation(user, idea);

    const profiles = resolveCreateProfiles(dto.approvalLevel, dto.requiredProfiles);
    const needsApproval = profiles.length > 0;
    const status = needsApproval ? ObservationStatus.PENDING_APPROVAL : ObservationStatus.EFFECTIVE;
    const storedLevel = inferStoredApprovalLevel(profiles);

    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ideaObservation.create({
        data: {
          ideaId,
          title,
          description,
          approvalLevel: storedLevel,
          status,
          createdById: user.id,
          approvalSlots: needsApproval
            ? {
                create: profiles.map((requiredProfile) => ({
                  requiredProfile,
                  status: ObservationSlotStatus.PENDING,
                })),
              }
            : undefined,
        },
        include: observationInclude,
      });
      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_OBSERVATION_CREATED',
        {
          observationId: created.id,
          approvalLevel: storedLevel,
          requiredProfiles: profiles,
          status,
        },
        tx,
      );
      return created;
    });

    return mapObservationToResponse(row);
  }

  async approve(user: AuthUser, ideaId: string, observationId: string) {
    const idea = await this.loadActiveIdea(ideaId);
    assertCanReadObservations(user, idea);

    const observation = await this.prisma.ideaObservation.findFirst({
      where: { id: observationId, ideaId, deletedAt: null },
      include: observationInclude,
    });
    if (!observation) {
      throw new NotFoundException('IDEA_OBSERVATION_NOT_FOUND');
    }
    if (observation.status !== ObservationStatus.PENDING_APPROVAL) {
      throw new ConflictException('IDEA_OBSERVATION_NOT_PENDING');
    }

    const pendingSlot = observation.approvalSlots.find(
      (slot) =>
        slot.status === ObservationSlotStatus.PENDING &&
        userMatchesSlot(user, idea.submitterUserId, slot.requiredProfile),
    );
    if (!pendingSlot) {
      throw new ForbiddenException('FORBIDDEN');
    }

    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.ideaObservationApprovalSlot.update({
        where: { id: pendingSlot.id },
        data: {
          status: ObservationSlotStatus.APPROVED,
          actorUserId: user.id,
          actedAt: now,
        },
      });

      const slots = await tx.ideaObservationApprovalSlot.findMany({
        where: { observationId },
      });
      const allApproved = slots.every((s) => s.status === ObservationSlotStatus.APPROVED);
      const nextStatus = allApproved ? ObservationStatus.APPROVED : ObservationStatus.PENDING_APPROVAL;

      const updated = await tx.ideaObservation.update({
        where: { id: observationId },
        data: { status: nextStatus },
        include: observationInclude,
      });

      await this.audit.append(
        ideaId,
        user.id,
        'IDEA_OBSERVATION_APPROVAL_RECORDED',
        {
          observationId,
          requiredProfile: pendingSlot.requiredProfile,
          nextStatus,
        },
        tx,
      );
      return updated;
    });

    return mapObservationToResponse(row);
  }

  private async loadActiveIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    throwIfIdeaMissing(idea);
    return idea;
  }
}