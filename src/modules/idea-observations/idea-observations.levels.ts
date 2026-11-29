import { ObservationApprovalLevel, UserProfile } from '@prisma/client';

/** COLLABORATOR slot = dono da ideia (submitter), não qualquer colaborador. */
export const SLOT_ORDER: UserProfile[] = [
  UserProfile.COLLABORATOR,
  UserProfile.ARCHITECT,
  UserProfile.PRODUCT_MANAGER,
  UserProfile.VICE_PRESIDENCY,
];

export const APPROVER_SWITCH_PROFILES: UserProfile[] = [...SLOT_ORDER];

export function sortApproverProfiles(profiles: UserProfile[]): UserProfile[] {
  const unique = [...new Set(profiles)];
  return unique.sort((a, b) => SLOT_ORDER.indexOf(a) - SLOT_ORDER.indexOf(b));
}

export function inferStoredApprovalLevel(
  profiles: UserProfile[],
): ObservationApprovalLevel {
  if (profiles.length === 0) {
    return ObservationApprovalLevel.NONE;
  }
  const set = new Set(profiles);
  if (
    set.has(UserProfile.COLLABORATOR) &&
    set.has(UserProfile.ARCHITECT) &&
    set.has(UserProfile.PRODUCT_MANAGER) &&
    set.has(UserProfile.VICE_PRESIDENCY)
  ) {
    return ObservationApprovalLevel.OWNER_ARCHITECT_PM_VP;
  }
  if (
    set.has(UserProfile.COLLABORATOR) &&
    set.has(UserProfile.ARCHITECT) &&
    set.has(UserProfile.PRODUCT_MANAGER)
  ) {
    return ObservationApprovalLevel.OWNER_ARCHITECT_PM;
  }
  if (set.has(UserProfile.COLLABORATOR) && set.has(UserProfile.ARCHITECT)) {
    return ObservationApprovalLevel.OWNER_AND_ARCHITECT;
  }
  return ObservationApprovalLevel.NONE;
}

export function resolveCreateProfiles(
  approvalLevel: ObservationApprovalLevel | undefined,
  requiredProfiles: UserProfile[] | undefined,
): UserProfile[] {
  if (requiredProfiles !== undefined) {
    const allowed = new Set(APPROVER_SWITCH_PROFILES);
    return sortApproverProfiles(requiredProfiles.filter((p) => allowed.has(p)));
  }
  return profilesForLevel(approvalLevel ?? ObservationApprovalLevel.NONE);
}

export function profilesForLevel(level: ObservationApprovalLevel): UserProfile[] {
  switch (level) {
    case ObservationApprovalLevel.NONE:
      return [];
    case ObservationApprovalLevel.OWNER_AND_ARCHITECT:
      return [UserProfile.COLLABORATOR, UserProfile.ARCHITECT];
    case ObservationApprovalLevel.OWNER_ARCHITECT_PM:
      return [UserProfile.COLLABORATOR, UserProfile.ARCHITECT, UserProfile.PRODUCT_MANAGER];
    case ObservationApprovalLevel.OWNER_ARCHITECT_PM_VP:
      return [
        UserProfile.COLLABORATOR,
        UserProfile.ARCHITECT,
        UserProfile.PRODUCT_MANAGER,
        UserProfile.VICE_PRESIDENCY,
      ];
    default:
      return [];
  }
}