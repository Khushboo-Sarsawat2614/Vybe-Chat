import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ForbiddenError } from '../utils/errors';

/**
 * Verifies Origin/Referer on cookie-authenticated state-changing endpoints
 * to prevent cross-site request forgery in addition to SameSite cookies.
 */
export function csrfOriginGuard(req: Request, _res: Response, next: NextFunction): void {
  if (env.isTest || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Allow non-browser API clients using Bearer tokens without Origin header
    if (req.headers.authorization?.startsWith('Bearer ')) {
      next();
      return;
    }
    // For cookie-only endpoints like /auth/refresh, verify Referer if Origin is absent
    const referer = req.headers.referer;
    if (!referer) {
      next();
      return;
    }
    const allowedByReferer = env.corsOrigins.some((allowed) => referer.startsWith(allowed));
    if (!allowedByReferer) {
      next(new ForbiddenError('CSRF origin verification failed'));
      return;
    }
    next();
    return;
  }

  if (!env.corsOrigins.includes(origin)) {
    next(new ForbiddenError('Origin not permitted for state-changing request'));
    return;
  }

  next();
}
