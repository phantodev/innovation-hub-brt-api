import { ForbiddenException } from '@nestjs/common';
import { UserProfile } from '@prisma/client';

import type { AuthUser } from '../auth/auth-user.types';
const READ_PROFILES: UserProfile[] = [
  UserProfile.ARCHITECT,
  UserProfile.ADMIN,
  UserProfile.PRODUCT_MANAGER,
  UserProfile.VICE_PRESIDENCY,
  UserProfile.EXECUTIVE,
];

export function assertCanReadObservations(
  user: AuthUser,
  idea: { submitterUserId: string },
): void {
  if (idea.submitterUserId === user.id) return;
  if (READ_PROFILES.includes(user.profile)) return;
  throw new ForbiddenException('FORBIDDEN');
}

const CREATE_PROFILES: UserProfile[] = [
  UserProfile.ARCHITECT,
  UserProfile.ADMIN,
  UserProfile.PRODUCT_MANAGER,
  UserProfile.VICE_PRESIDENCY,
  UserProfile.EXECUTIVE,
];

export function assertCanCreateObservation(
  user: AuthUser,
  idea: { submitterUserId: string },
): void {
  if (idea.submitterUserId === user.id && user.profile !== UserProfile.ADMIN) return;
  if (CREATE_PROFILES.includes(user.profile)) return;
  throw new ForbiddenException('FORBIDDEN');
}

export function userMatchesSlot(
  user: AuthUser,
  ideaSubmitterId: string,
  requiredProfile: UserProfile,
): boolean {
  if (requiredProfile === UserProfile.COLLABORATOR) {
    return user.id === ideaSubmitterId;
  }
  if (requiredProfile === UserProfile.VICE_PRESIDENCY) {
    return user.profile === UserProfile.VICE_PRESIDENCY || user.profile === UserProfile.EXECUTIVE;
  }
  return user.profile === requiredProfile;
}