import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import type { AuthUser } from '../auth-user.types';
import { CookieService } from '../cookie.service';
import { JwtTokenService } from '../jwt-token.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthService } from '../auth.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cookies: CookieService,
    private readonly jwt: JwtTokenService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { authUser?: AuthUser }>();
    const res = context.switchToHttp().getResponse<Response>();

    const access = this.cookies.readAccess(req);
    if (access) {
      try {
        const claims = await this.jwt.verifyAccess(access);
        const user = await this.auth.resolveActiveUser(claims.sub);
        if (user.profile !== claims.profile) {
          throw new UnauthorizedException('SESSION_STALE');
        }
        req.authUser = user;
        return true;
      } catch {
        // tenta refresh abaixo
      }
    }

    const refresh = this.cookies.readRefresh(req);
    if (!refresh) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }

    try {
      const session = await this.auth.refreshSession(refresh, res);
      req.authUser = session;
      return true;
    } catch {
      this.cookies.clearAuth(res);
      throw new UnauthorizedException('UNAUTHORIZED');
    }
  }
}