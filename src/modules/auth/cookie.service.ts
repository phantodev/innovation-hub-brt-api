import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';

import { authSecurityConfig } from './auth.config';
import {
  ACCESS_COOKIE_NAME,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE_NAME,
  REFRESH_TTL_SECONDS,
} from './auth.constants';

@Injectable()
export class CookieService {
  private readonly config = authSecurityConfig();

  private baseCookieOptions(): {
    httpOnly: boolean;
    path: string;
    sameSite: 'lax';
    secure: boolean;
  } {
    return {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: this.config.cookieMode === 'secure',
    };
  }

  setAccess(res: Response, token: string): void {
    res.cookie(ACCESS_COOKIE_NAME, token, {
      ...this.baseCookieOptions(),
      maxAge: ACCESS_TTL_SECONDS * 1000,
    });
  }

  setRefresh(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      ...this.baseCookieOptions(),
      maxAge: REFRESH_TTL_SECONDS * 1000,
    });
  }

  clearAuth(res: Response): void {
    const opts = this.baseCookieOptions();
    res.clearCookie(ACCESS_COOKIE_NAME, opts);
    res.clearCookie(REFRESH_COOKIE_NAME, opts);
  }

  readAccess(req: Request): string | undefined {
    return readCookie(req, ACCESS_COOKIE_NAME);
  }

  readRefresh(req: Request): string | undefined {
    return readCookie(req, REFRESH_COOKIE_NAME);
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}