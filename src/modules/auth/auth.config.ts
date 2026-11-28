const LOCAL_JWT_SECRET = 'local-only-innovation-hub-jwt-32b-secret!!';
const LOCAL_CSRF_SECRET = 'local-only-innovation-hub-csrf-32-secret!!';

export type CookieMode = 'secure' | 'insecure-local';

export type AuthSecurityConfig = {
  jwtSecret: Uint8Array;
  csrfSecret: Buffer;
  corsOrigins: readonly string[];
  cookieMode: CookieMode;
  appPublicUrl: string;
};

function readRequiredSecret(value: string | undefined, fallback: string): Uint8Array {
  const raw = (value ?? fallback).trim();
  if (raw.length < 32) {
    throw new Error('JWT secret must be at least 32 characters');
  }
  return new TextEncoder().encode(raw);
}

function readCsrfSecret(value: string | undefined, fallback: string): Buffer {
  const raw = (value ?? fallback).trim();
  if (raw.length < 16) {
    throw new Error('CSRF secret must be at least 16 characters');
  }
  return Buffer.from(raw, 'utf8');
}

export function authSecurityConfig(
  env: NodeJS.ProcessEnv = process.env,
): AuthSecurityConfig {
  const corsOrigin = env.CORS_ORIGIN ?? 'http://localhost:3000';
  const cookieMode =
    env.AUTH_COOKIE_MODE === 'secure' ? 'secure' : 'insecure-local';

  return {
    jwtSecret: readRequiredSecret(env.AUTH_JWT_SECRET, LOCAL_JWT_SECRET),
    csrfSecret: readCsrfSecret(env.AUTH_CSRF_SECRET, LOCAL_CSRF_SECRET),
    corsOrigins: corsOrigin.split(',').map((o) => o.trim()),
    cookieMode,
    appPublicUrl: (env.APP_PUBLIC_URL ?? 'http://localhost:3000').replace(
      /\/$/,
      '',
    ),
  };
}