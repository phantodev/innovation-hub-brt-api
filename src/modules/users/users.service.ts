import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserProfile, UserStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { authSecurityConfig } from '../auth/auth.config';
import { INVITE_TTL_SECONDS } from '../auth/auth.constants';
import { hashOpaqueToken, newOpaqueToken } from '../auth/token-hash';
import type { CreateInviteDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(): Promise<
    {
      id: string;
      email: string;
      name: string | null;
      profile: UserProfile;
      status: UserStatus;
      departmentId: string;
    }[]
  > {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        profile: true,
        status: true,
        departmentId: true,
      },
      orderBy: [{ status: 'asc' }, { email: 'asc' }],
    });
  }

  async createInvite(dto: CreateInviteDto): Promise<{
    userId: string;
    email: string;
    inviteLink: string;
    expiresAt: Date;
  }> {
    const email = dto.email.trim().toLowerCase();
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!department) {
      throw new NotFoundException('DEPARTMENT_NOT_FOUND');
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('EMAIL_ALREADY_EXISTS');
    }

    const rawToken = newOpaqueToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_SECONDS * 1000);
    const appUrl = authSecurityConfig().appPublicUrl;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          name: dto.name?.trim() ?? null,
          profile: dto.profile,
          status: UserStatus.PENDING_INVITE,
          departmentId: dto.departmentId,
          invitedAt: new Date(),
        },
      });

      await tx.inviteToken.create({
        data: {
          userId: created.id,
          tokenHash: hashOpaqueToken(rawToken),
          expiresAt,
        },
      });

      return created;
    });

    const inviteLink = `${appUrl}/accept-invite?token=${encodeURIComponent(rawToken)}`;
    if (!inviteLink.includes('token=')) {
      throw new BadRequestException('INVITE_LINK_FAILED');
    }

    return {
      userId: user.id,
      email: user.email,
      inviteLink,
      expiresAt,
    };
  }
}