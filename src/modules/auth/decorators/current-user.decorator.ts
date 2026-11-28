import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

import type { AuthUser } from '../auth-user.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<Request & { authUser?: AuthUser }>();
    if (!req.authUser) {
      throw new Error('Auth user missing');
    }
    return req.authUser;
  },
);