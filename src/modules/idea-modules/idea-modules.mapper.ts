import type { IdeaModule } from '@prisma/client';

import type { IdeaModuleResponseDto } from './idea-modules.dto';

export function mapIdeaModuleToResponse(row: IdeaModule): IdeaModuleResponseDto {
  return {
    id: row.id,
    ideaId: row.ideaId,
    name: row.name,
    description: row.description,
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  };
}