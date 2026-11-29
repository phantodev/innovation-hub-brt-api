import type { BusinessRule } from '@prisma/client';

import type { BusinessRuleResponseDto } from './business-rules.dto';

export function mapBusinessRuleToResponse(row: BusinessRule): BusinessRuleResponseDto {
  return {
    id: row.id,
    ideaId: row.ideaId,
    code: row.code,
    description: row.description,
    requirementId: row.requirementId,
    updatedAt: row.updatedAt.toISOString(),
  };
}