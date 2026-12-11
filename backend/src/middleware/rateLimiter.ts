import { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env';
import { getRedisClient, recordRateLimitHit } from '../config/redis';

function buildStore(prefix: string) {
  const client = getRedisClient();
  if (!client) return undefined;
  return new RedisStore({
    prefix: `vybe:rl:${prefix}:`,
    sendCommand: (...args: string[]) =>
      client.call(args[0], ...args.slice(1)) as Promise<never>,
  });
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  prefix: string;
  keyByUser?: boolean;
}) {
  return rateLimit({
    windowMs: options.windowMs,
    max: env.isTest ? 1000 : options.max,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildStore(options.prefix),
    keyGenerator: (req: Request) => {
      if (options.keyByUser && req.user?.id) {
        return `user:${req.user.id}`;
      }
      return req.ip || 'unknown';
    },
    handler: (_req, res, _next, opts) => {
      void recordRateLimitHit(options.prefix);
      res.status(opts.statusCode).json(opts.message);
    },
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please slow down and try again shortly.',
      },
    },
  });
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  prefix: 'auth',
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  prefix: 'api',
  keyByUser: true,
});
