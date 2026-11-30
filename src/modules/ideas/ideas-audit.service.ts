import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

export type IdeaAuditAction =
  | 'IDEA_CREATED'
  | 'IDEA_UPDATED'
  | 'IDEA_SOFT_DELETED'
  | 'IDEA_MODULE_CREATED'
  | 'IDEA_MODULE_UPDATED'
  | 'IDEA_MODULE_SOFT_DELETED'
  | 'REQUIREMENT_CREATED'
  | 'REQUIREMENT_UPDATED'
  | 'REQUIREMENT_CONTENT_VERSIONED'
  | 'REQUIREMENT_ARCHITECT_OBSERVATIONS_UPDATED'
  | 'REQUIREMENT_SOFT_DELETED'
  | 'BUSINESS_RULE_CREATED'
  | 'BUSINESS_RULE_UPDATED'
  | 'BUSINESS_RULE_SOFT_DELETED'
  | 'IDEA_OBSERVATION_CREATED'
  | 'IDEA_OBSERVATION_APPROVAL_RECORDED'
  | 'IDEA_OVERVIEW_REVIEWED'
  | 'IDEA_OVERVIEW_SUGGESTION_APPLIED'
  | 'IDEA_MODULES_ERALDINHO_DISCOVERED';

@Injectable()
export class IdeasAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async append(
    ideaId: string,
    actorUserId: string,
    action: IdeaAuditAction,
    diff: Record<string, unknown>,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.ideaAuditEvent.create({
      data: {
        ideaId,
        actorUserId,
        action,
        diff: diff as Prisma.InputJsonValue,
      },
    });
  }
}