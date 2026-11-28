import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserProfile } from '@prisma/client';
import type { Request } from 'express';

import type { AuthUser } from '../auth-user.types';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserProfile[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { authUser?: AuthUser }>();
    const user = req.authUser;
    if (!user || !roles.includes(user.profile)) {
      throw new ForbiddenException('FORBIDDEN');
    }
    return true;
  }
}