import type {
  IdeaObservation,
  IdeaObservationApprovalSlot,
  User,
} from '@prisma/client';

import type { IdeaObservationResponseDto } from './idea-observations.dto';
import { SLOT_ORDER } from './idea-observations.levels';

type Row = IdeaObservation & {
  approvalSlots: (IdeaObservationApprovalSlot & { actor: Pick<User, 'name'> | null })[];
};

function sortSlots(
  slots: Row['approvalSlots'],
): Row['approvalSlots'] {
  return [...slots].sort(
    (a, b) => SLOT_ORDER.indexOf(a.requiredProfile) - SLOT_ORDER.indexOf(b.requiredProfile),
  );
}

export function mapObservationToResponse(row: Row): IdeaObservationResponseDto {
  const slots = sortSlots(row.approvalSlots);
  return {
    id: row.id,
    ideaId: row.ideaId,
    title: row.title,
    description: row.description,
    approvalLevel: row.approvalLevel,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    createdByUserId: row.createdById,
    approvalSlots: slots.map((slot) => ({
      requiredProfile: slot.requiredProfile,
      status: slot.status,
      actorDisplayName: slot.actor?.name ?? null,
      actedAt: slot.actedAt?.toISOString() ?? null,
    })),
  };
}