import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserProfile } from '@prisma/client';

import type { AuthUser } from '../auth/auth-user.types';

export function assertCanReadIdea(
  user: AuthUser,
  idea: { submitterUserId: string },
): void {
  if (idea.submitterUserId === user.id) return;
  if (user.profile === UserProfile.ARCHITECT || user.profile === UserProfile.ADMIN) return;
  throw new ForbiddenException('FORBIDDEN');
}

export function assertOwnerMutate(user: AuthUser, idea: { submitterUserId: string }): void {
  if (user.profile === UserProfile.ADMIN) {
    throw new ForbiddenException('FORBIDDEN');
  }
  if (idea.submitterUserId !== user.id) {
    throw new ForbiddenException('FORBIDDEN');
  }
}

export function assertArchitectOnly(user: AuthUser): void {
  if (user.profile !== UserProfile.ARCHITECT) {
    throw new ForbiddenException('FORBIDDEN');
  }
}

export function assertOwnerOnly(user: AuthUser, idea: { submitterUserId: string }): void {
  assertOwnerMutate(user, idea);
}

export function throwIfIdeaMissing<T extends { deletedAt: Date | null }>(
  idea: T | null,
): asserts idea is T {
  if (!idea || idea.deletedAt) {
    throw new NotFoundException('IDEA_NOT_FOUND');
  }
}