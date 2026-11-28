import { ForbiddenException, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

import { authSecurityConfig } from '../auth.config';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, CSRF_LIFETIME_SECONDS } from '../auth.constants';

type CsrfClaims = {
  nonce: string;
  issuedAt: number;
  expiresAt: number;
};

@Injectable()
export class CsrfService {
  private readonly config = authSecurityConfig();

  issueCsrf(res: Response): { csrfToken: string } {
    const now = Date.now();
    const token = this.signToken({
      nonce: randomBytes(16).toString('base64url'),
      issuedAt: now,
      expiresAt: now + CSRF_LIFETIME_SECONDS * 1000,
    });
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      path: '/',
      sameSite: 'lax',
      maxAge: CSRF_LIFETIME_SECONDS * 1000,
      secure: this.config.cookieMode === 'secure',
    });
    return { csrfToken: token };
  }

  assertCsrf(req: Request): void {
    const header = readHeader(req);
    const cookie = readCookie(req);
    if (!header || !cookie || header !== cookie) {
      throw new ForbiddenException('CSRF_INVALID');
    }
    try {
      this.verifyToken(header, Date.now());
    } catch {
      throw new ForbiddenException('CSRF_INVALID');
    }
  }

  private signToken(claims: CsrfClaims): string {
    const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
    const signature = createHmac('sha256', this.config.csrfSecret)
      .update(payload)
      .digest('base64url');
    return `${payload}.${signature}`;
  }

  private verifyToken(token: string, now: number): CsrfClaims {
    const [payload, signature] = token.split('.');
    if (!payload || !signature) {
      throw new Error('Malformed');
    }
    const expected = createHmac('sha256', this.config.csrfSecret)
      .update(payload)
      .digest('base64url');
    if (!safeEqual(signature, expected)) {
      throw new Error('Bad sig');
    }
    const claims = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as CsrfClaims;
    if (claims.expiresAt <= now) {
      throw new Error('Expired');
    }
    return claims;
  }
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function readHeader(req: Request): string | undefined {
  const header = req.headers[CSRF_HEADER_NAME.toLowerCase()];
  const candidate = Array.isArray(header) ? header[0] : header;
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : undefined;
}

function readCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[CSRF_COOKIE_NAME];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}