import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;
let redisPub: Redis | null = null;
let redisSub: Redis | null = null;
let redisReady = false;

// In-memory fallback used ONLY when REDIS_OPTIONAL=true or NODE_ENV=test and Redis is offline
const memoryPresence = new Map<string, Set<string>>();

function createRedisInstance(name: string): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: env.REDIS_OPTIONAL || env.isTest ? 1 : null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (times) => {
      if ((env.REDIS_OPTIONAL || env.isTest) && times > 2) {
        return null;
      }
      return Math.min(times * 250, 3000);
    },
  });

  client.on('ready', () => {
    redisReady = true;
    logger.info({ component: 'redis', client: name }, 'Redis connection ready');
  });

  client.on('error', (err) => {
    redisReady = false;
    if (!env.isTest) {
      logger.warn({ component: 'redis', client: name, message: err.message }, 'Redis connection error');
    }
  });

  client.on('end', () => {
    redisReady = false;
  });

  return client;
}

export async function initRedis(): Promise<{
  client: Redis | null;
  pub: Redis | null;
  sub: Redis | null;
  connected: boolean;
}> {
  if (env.isTest) {
    return { client: null, pub: null, sub: null, connected: false };
  }

  redisClient = createRedisInstance('main');
  redisPub = createRedisInstance('socket-pub');
  redisSub = createRedisInstance('socket-sub');

  try {
    await Promise.all([redisClient.connect(), redisPub.connect(), redisSub.connect()]);
    redisReady = true;
    return { client: redisClient, pub: redisPub, sub: redisSub, connected: true };
  } catch (err) {
    redisReady = false;
    if (env.REDIS_OPTIONAL) {
      logger.warn(
        { component: 'redis', error: (err as Error).message },
        'Redis unavailable; running in degraded single-instance mode (REDIS_OPTIONAL=true)',
      );
      await closeRedis();
      return { client: null, pub: null, sub: null, connected: false };
    }
    throw err;
  }
}

export function getRedisClient(): Redis | null {
  return redisReady ? redisClient : null;
}

export function isRedisConnected(): boolean {
  return redisReady;
}

export async function closeRedis(): Promise<void> {
  const instances = [redisClient, redisPub, redisSub].filter(Boolean) as Redis[];
  await Promise.allSettled(instances.map((c) => c.quit()));
  redisClient = null;
  redisPub = null;
  redisSub = null;
  redisReady = false;
}

export async function markSocketOnline(userId: string, socketId: string): Promise<void> {
  const client = getRedisClient();
  if (client) {
    await client.sadd(`vybe:presence:sockets:${userId}`, socketId);
    await client.sadd('vybe:presence:online_users', userId);
    await client.expire(`vybe:presence:sockets:${userId}`, 60 * 60 * 24);
    return;
  }

  if (!memoryPresence.has(userId)) {
    memoryPresence.set(userId, new Set());
  }
  memoryPresence.get(userId)!.add(socketId);
}

export async function markSocketOffline(userId: string, socketId: string): Promise<boolean> {
  const client = getRedisClient();
  if (client) {
    await client.srem(`vybe:presence:sockets:${userId}`, socketId);
    const remaining = await client.scard(`vybe:presence:sockets:${userId}`);
    if (remaining === 0) {
      await client.srem('vybe:presence:online_users', userId);
      return true;
    }
    return false;
  }

  const sockets = memoryPresence.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      memoryPresence.delete(userId);
      return true;
    }
  }
  return false;
}

export async function getOnlineUserIds(): Promise<string[]> {
  const client = getRedisClient();
  if (client) {
    return client.smembers('vybe:presence:online_users');
  }
  return Array.from(memoryPresence.keys());
}

// Lightweight Redis JSON cache helpers (gracefully no-op when Redis is offline)
export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSetJson(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Non-fatal cache write failure
  }
}

export async function cacheDelete(key: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.del(key);
  } catch {
    // Non-fatal cache delete failure
  }
}

export async function recordRateLimitHit(prefix: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.hincrby('vybe:metrics:rate_limits', prefix, 1);
  } catch {
    // Ignore metric failure
  }
}

export async function getRateLimitStats(): Promise<Record<string, number>> {
  const client = getRedisClient();
  if (!client) return {};
  try {
    const raw = await client.hgetall('vybe:metrics:rate_limits');
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw)) {
      out[k] = Number(v) || 0;
    }
    return out;
  } catch {
    return {};
  }
}
