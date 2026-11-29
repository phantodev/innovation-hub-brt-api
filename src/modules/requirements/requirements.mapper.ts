import type { Requirement, RequirementVersion } from '@prisma/client';

import type {
  RequirementResponseDto,
  RequirementVersionResponseDto,
} from './requirements.dto';

export function mapVersionToResponse(row: RequirementVersion): RequirementVersionResponseDto {
  return {
    id: row.id,
    requirementId: row.requirementId,
    version: row.version,
    content: row.content,
    authorUserId: row.authorUserId,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapRequirementToResponse(
  row: Requirement,
  currentVersion?: RequirementVersion | null,
): RequirementResponseDto {
  return {
    id: row.id,
    ideaId: row.ideaId,
    ideaModuleId: row.ideaModuleId,
    code: row.code,
    title: row.title,
    summary: row.summary,
    category: row.category,
    layer: row.layer,
    status: row.status,
    architectComplement: row.architectComplement,
    currentVersionId: row.currentVersionId ?? '',
    updatedAt: row.updatedAt.toISOString(),
    currentVersion: currentVersion ? mapVersionToResponse(currentVersion) : undefined,
  };
}