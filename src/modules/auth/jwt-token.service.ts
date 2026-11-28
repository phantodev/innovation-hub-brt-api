import { Injectable } from '@nestjs/common';
import { UserProfile } from '@prisma/client';
import { SignJWT, jwtVerify } from 'jose';

import { authSecurityConfig } from './auth.config';
import { ACCESS_TTL_SECONDS } from './auth.constants';

export type AccessTokenClaims = {
  sub: string;
  email: string;
  profile: UserProfile;
  typ: 'access';
};

@Injectable()
export class JwtTokenService {
  private readonly config = authSecurityConfig();

  async signAccess(user: {
    id: string;
    email: string;
    profile: UserProfile;
  }): Promise<string> {
    return new SignJWT({
      email: user.email,
      profile: user.profile,
      typ: 'access',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
      .sign(this.config.jwtSecret);
  }

  async verifyAccess(token: string): Promise<AccessTokenClaims> {
    const { payload } = await jwtVerify(token, this.config.jwtSecret, {
      algorithms: ['HS256'],
    });

    if (payload.typ !== 'access' || typeof payload.sub !== 'string') {
      throw new Error('Invalid access token');
    }

    return {
      sub: payload.sub,
      email: String(payload.email ?? ''),
      profile: payload.profile as UserProfile,
      typ: 'access',
    };
  }
}