import { UserProfile } from '@prisma/client';

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  profile: UserProfile;
  departmentId: string;
  status: 'ACTIVE';
};