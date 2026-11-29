import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

export type IdeaAuditAction =
  | 'IDEA_CREATED'
  | 'IDEA_UPDATED'
  | 'IDEA_SOFT_DELETED';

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