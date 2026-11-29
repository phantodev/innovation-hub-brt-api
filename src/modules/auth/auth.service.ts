import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import type { Response } from 'express';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from './auth-user.types';
import { CookieService } from './cookie.service';
import { JwtTokenService } from './jwt-token.service';
import { PasswordService } from './password.service';
import { REFRESH_TTL_SECONDS } from './auth.constants';
import { hashOpaqueToken, newOpaqueToken, safeEqualHex } from './token-hash';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtTokenService,
    private readonly cookies: CookieService,
  ) {}

  async resolveActiveUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }
    return this.toAuthUser(user);
  }

  async login(
    email: string,
    password: string,
    res: Response,
  ): Promise<{ user: AuthSessionUser }> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !user.passwordHash ||
      !(await this.passwords.verify(password, user.passwordHash))
    ) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    await this.establishSession(user.id, res);
    return { user: this.toSessionUser(user) };
  }

  async sessionFromRequest(userId: string): Promise<{ user: AuthSessionUser }> {
    const user = await this.resolveActiveUser(userId);
    return { user: this.toSessionUser(user) };
  }

  async refreshSession(refreshToken: string, res: Response): Promise<AuthUser> {
    const hash = hashOpaqueToken(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: {
        tokenHash: hash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }

    if (stored.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    await this.establishSession(stored.userId, res);
    return this.toAuthUser(stored.user);
  }

  async logout(refreshToken: string | undefined, res: Response): Promise<void> {
    if (refreshToken) {
      const hash = hashOpaqueToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: hash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    this.cookies.clearAuth(res);
  }

  async acceptInvite(
    input: {
      token: string;
      password: string;
      name?: string;
    },
    res: Response,
  ): Promise<{ user: AuthSessionUser }> {
    const hash = hashOpaqueToken(input.token);
    const invite = await this.prisma.inviteToken.findFirst({
      where: {
        tokenHash: hash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!invite || !safeEqualHex(invite.tokenHash, hash)) {
      throw new BadRequestException('INVITE_INVALID');
    }

    if (invite.user.status !== UserStatus.PENDING_INVITE) {
      throw new BadRequestException('INVITE_ALREADY_USED');
    }

    const passwordHash = await this.passwords.hash(input.password);

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.inviteToken.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });

      return tx.user.update({
        where: { id: invite.userId },
        data: {
          passwordHash,
          status: UserStatus.ACTIVE,
          activatedAt: new Date(),
          name: input.name?.trim() || invite.user.name,
        },
      });
    });

    await this.establishSession(user.id, res);
    return { user: this.toSessionUser(user) };
  }

  private async establishSession(userId: string, res: Response): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const access = await this.jwt.signAccess(user);
    const refreshRaw = newOpaqueToken();

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashOpaqueToken(refreshRaw),
        expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
      },
    });

    this.cookies.setAccess(res, access);
    this.cookies.setRefresh(res, refreshRaw);
  }

  private toAuthUser(user: {
    id: string;
    email: string;
    name: string | null;
    profile: AuthUser['profile'];
    departmentId: string;
    status: UserStatus;
  }): AuthUser {
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      profile: user.profile,
      departmentId: user.departmentId,
      status: 'ACTIVE',
    };
  }

  private toSessionUser(user: {
    id: string;
    email: string;
    name: string | null;
    profile: AuthUser['profile'];
  }): AuthSessionUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      profile: user.profile,
    };
  }
}

export type AuthSessionUser = {
  id: string;
  email: string;
  name: string | null;
  profile: AuthUser['profile'];
};