import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database';
import { verifyAccessToken } from '../utils/crypto';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        username: string;
        role: string;
        sessionId: string;
      };
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken = req.cookies?.vybe_access_token as string | undefined;
    const token = bearerToken || cookieToken;

    if (!token) {
      throw new UnauthorizedError('Missing authentication token');
    }

    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('Account not found');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenError('Account is suspended or deactivated');
    }

    if (user.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedError('Session has been invalidated');
    }

    const session = await prisma.session.findFirst({
      where: {
        id: payload.sessionId,
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });

    if (!session) {
      throw new UnauthorizedError('Session expired or revoked');
    }

    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      sessionId: session.id,
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError || err instanceof ForbiddenError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient privileges'));
      return;
    }
    next();
  };
}
