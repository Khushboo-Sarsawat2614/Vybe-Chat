import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  role: string;
  tokenVersion: number;
  sessionId: string;
}

export interface RefreshTokenPayload {
  sub: string;
  sessionId: string;
  familyId: string;
  jti: string;
}

export async function hashPassword(password: string): Promise<string> {
  const cost = env.isTest ? 6 : 12;
  return bcrypt.hash(password, cost);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'vybe-api',
    audience: 'vybe-client',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'vybe-api',
    audience: 'vybe-client',
  }) as AccessTokenPayload;
}

export function signRefreshToken(payload: RefreshTokenPayload, rememberMe: boolean): string {
  const days = rememberMe ? Math.max(env.JWT_REFRESH_EXPIRES_DAYS, 30) : env.JWT_REFRESH_EXPIRES_DAYS;
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: `${days}d`,
    issuer: 'vybe-api',
    audience: 'vybe-refresh',
  });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'vybe-api',
    audience: 'vybe-refresh',
  }) as RefreshTokenPayload;
}

/**
 * Strips dangerous HTML/script characters from user-provided plain text fields.
 */
export function sanitizePlainText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim();
}
