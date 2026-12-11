import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory store backing Prisma mock for integration tests
const store = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  devices: new Map<string, any>(),
  tokens: new Map<string, any>(),
  notifications: [] as any[],
  loginAttempts: [] as any[],
  auditLogs: [] as any[],
};

let seq = 1;
const nextId = (prefix: string) => `${prefix}_${seq++}`;

vi.mock('../src/config/database', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $disconnect: vi.fn(async () => undefined),
    $transaction: vi.fn(async (arg: any) => {
      if (typeof arg === 'function') {
        return arg(prismaMock);
      }
      return Promise.all(arg);
    }),
    user: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const u of store.users.values()) {
          if (where?.OR) {
            for (const cond of where.OR) {
              if (cond.email && u.email === cond.email) return u;
              if (cond.username && u.username === cond.username) return u;
              if (cond.googleId && u.googleId === cond.googleId) return u;
            }
          }
        }
        return null;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return store.users.get(where.id) || null;
        if (where?.email) {
          for (const u of store.users.values()) {
            if (u.email === where.email) return u;
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || nextId('usr');
        const user = {
          id,
          email: data.email,
          username: data.username,
          passwordHash: data.passwordHash ?? null,
          googleId: data.googleId ?? null,
          role: 'USER',
          status: 'ACTIVE',
          emailVerified: Boolean(data.emailVerified),
          emailVerifiedAt: data.emailVerifiedAt ?? null,
          tokenVersion: 0,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: data.lastLoginAt ?? new Date(),
          lastSeenAt: data.lastSeenAt ?? new Date(),
          profile: data.profile?.create
            ? {
                id: nextId('prof'),
                userId: id,
                displayName: data.profile.create.displayName,
                bio: data.profile.create.bio ?? null,
                avatarUrl: null,
                coverUrl: null,
                customStatus: data.profile.create.customStatus ?? null,
                presenceStatus: 'ONLINE',
                primaryColor: '#7C3AED',
                accentColor: '#06B6D4',
                profileFrame: 'neon-pulse',
                badges: data.profile.create.badges ?? [],
                xp: data.profile.create.xp ?? 50,
                level: data.profile.create.level ?? 1,
                universePreset: 'aurora-nebula',
              }
            : null,
          theme: data.theme?.create
            ? {
                id: nextId('thm'),
                userId: id,
                preset: data.theme.create.preset ?? 'CYBERPUNK',
                primaryColor: data.theme.create.primaryColor ?? '#7C3AED',
                accentColor: data.theme.create.accentColor ?? '#06B6D4',
                bubbleStyle: 'glass-glow',
                backgroundStyle: 'cosmic-grid',
                cursorStyle: 'neon-orb',
                messageAnimation: 'spring-glide',
                soundEnabled: true,
                effectsEnabled: true,
                reducedMotion: false,
                unlockedThemes: ['CYBERPUNK', 'AMOLED_DARK', 'GLASSMORPHISM', 'MIDNIGHT_BLUE', 'MINIMAL_WHITE'],
              }
            : null,
          mood: data.mood?.create
            ? {
                id: nextId('mood'),
                userId: id,
                currentMood: data.mood.create.currentMood ?? 'CHILL',
                customEmoji: data.mood.create.customEmoji ?? '✨',
                customNote: data.mood.create.customNote ?? null,
                autoAdjustTheme: true,
              }
            : null,
        };
        store.users.set(id, user);
        if (data.verificationTokens?.create) {
          const vt = {
            id: nextId('vt'),
            userId: id,
            ...data.verificationTokens.create,
            usedAt: null,
          };
          store.tokens.set(vt.tokenHash, vt);
        }
        if (data.notifications?.create) {
          store.notifications.push({
            id: nextId('notif'),
            recipientId: id,
            isRead: false,
            createdAt: new Date(),
            ...data.notifications.create,
          });
        }
        return user;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const user = store.users.get(where.id);
        if (!user) throw new Error('User not found');
        if (data.tokenVersion?.increment) {
          user.tokenVersion += data.tokenVersion.increment;
        }
        Object.assign(user, {
          ...data,
          tokenVersion: user.tokenVersion,
        });
        return user;
      }),
    },
    device: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.userId_deviceFingerprint.userId}:${where.userId_deviceFingerprint.deviceFingerprint}`;
        const existing = store.devices.get(key);
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        const dev = { id: nextId('dev'), ...create };
        store.devices.set(key, dev);
        return dev;
      }),
    },
    session: {
      create: vi.fn(async ({ data }: any) => {
        const sess = {
          ...data,
          revokedAt: null,
          revokedReason: null,
          createdAt: new Date(),
          lastUsedAt: new Date(),
          device: { deviceName: 'Test Browser', browser: 'Vitest', os: 'Node' },
        };
        store.sessions.set(sess.id, sess);
        return sess;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const sess = store.sessions.get(where.id);
        if (!sess) return null;
        return { ...sess, user: store.users.get(sess.userId) };
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const sess of store.sessions.values()) {
          if (
            (!where.id || sess.id === where.id) &&
            (!where.userId || sess.userId === where.userId) &&
            (where.revokedAt === null ? sess.revokedAt === null : true)
          ) {
            return sess;
          }
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(store.sessions.values()).filter(
          (s) => s.userId === where.userId && s.revokedAt === null,
        );
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const sess = store.sessions.get(where.id);
        if (sess) Object.assign(sess, data);
        return sess;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        for (const sess of store.sessions.values()) {
          const matchUser = !where.userId || sess.userId === where.userId;
          const matchId = !where.id || sess.id === where.id;
          const matchFamily = !where.familyId || sess.familyId === where.familyId;
          if (matchUser && matchId && matchFamily && sess.revokedAt === null) {
            Object.assign(sess, data);
          }
        }
        return { count: 1 };
      }),
    },
    loginAttempt: {
      create: vi.fn(async ({ data }: any) => {
        const entry = { id: nextId('la'), createdAt: new Date(), ...data };
        store.loginAttempts.push(entry);
        return entry;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        store.loginAttempts.filter((l) => l.userId === where.userId),
      ),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        store.auditLogs.push(data);
        return data;
      }),
    },
    userTheme: {
      upsert: vi.fn(async ({ where, update }: any) => {
        const user = store.users.get(where.userId);
        Object.assign(user.theme, update);
        return user.theme;
      }),
    },
    userMood: {
      upsert: vi.fn(async ({ where, update }: any) => {
        const user = store.users.get(where.userId);
        Object.assign(user.mood, update);
        return user.mood;
      }),
    },
    profile: {
      update: vi.fn(async ({ where, data }: any) => {
        const user = store.users.get(where.userId);
        Object.assign(user.profile, data);
        return user.profile;
      }),
    },
    conversationMember: { findMany: vi.fn(async () => []) },
    friendship: { findMany: vi.fn(async () => []) },
    friendRequest: { findMany: vi.fn(async () => []) },
    notification: {
      findMany: vi.fn(async ({ where }: any) =>
        store.notifications.filter((n) => n.recipientId === where.recipientId),
      ),
      count: vi.fn(async ({ where }: any) =>
        store.notifications.filter((n) => n.recipientId === where.recipientId && !n.isRead).length,
      ),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    friendshipStreak: { findMany: vi.fn(async () => []) },
    userAchievement: { count: vi.fn(async () => 1) },
  };

  return {
    prisma: prismaMock,
    checkDatabaseHealth: vi.fn(async () => true),
  };
});

import { createApp } from '../src/app';

describe('VYBE Auth & Dashboard API Integration', () => {
  const app = createApp();

  beforeEach(() => {
    store.users.clear();
    store.sessions.clear();
    store.devices.clear();
    store.tokens.clear();
    store.notifications = [];
    store.loginAttempts = [];
    store.auditLogs = [];
  });

  it('returns health status and auth providers', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
    expect(health.body.dependencies.postgres).toBe('up');

    const providers = await request(app).get('/api/v1/auth/providers');
    expect(providers.status).toBe(200);
    expect(providers.body.data.google).toBe(false);
    expect(providers.body.data.emailVerification).toBe(false);
  });

  it('rejects unauthenticated access to /auth/me and /dashboard/bootstrap', async () => {
    const meRes = await request(app).get('/api/v1/auth/me');
    expect(meRes.status).toBe(401);

    const dashRes = await request(app).get('/api/v1/dashboard/bootstrap');
    expect(dashRes.status).toBe(401);
  });

  it('supports signup, login, refresh token rotation, reuse detection, and theme/mood updates', async () => {
    const signupRes = await request(app).post('/api/v1/auth/signup').send({
      email: 'nova@vybe.app',
      username: 'nova_star',
      displayName: 'Nova Star',
      password: 'VybePassword1',
      rememberMe: true,
    });

    expect(signupRes.status).toBe(201);
    expect(signupRes.body.data.accessToken).toBeTruthy();
    expect(signupRes.body.data.user.username).toBe('nova_star');

    const cookies = signupRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const initialRefreshCookie = cookies[0];

    // Access protected /me
    const accessToken = signupRes.body.data.accessToken;
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('nova@vybe.app');

    // Update theme and mood
    const themeRes = await request(app)
      .patch('/api/v1/dashboard/theme')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ preset: 'NEON_PURPLE', primaryColor: '#A855F7' });
    expect(themeRes.status).toBe(200);
    expect(themeRes.body.data.theme.preset).toBe('NEON_PURPLE');

    const moodRes = await request(app)
      .patch('/api/v1/dashboard/mood')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentMood: 'CREATIVE', customEmoji: '🎨', customNote: 'Designing futures' });
    expect(moodRes.status).toBe(200);
    expect(moodRes.body.data.mood.currentMood).toBe('CREATIVE');

    // Dashboard bootstrap returns real state
    const dashRes = await request(app)
      .get('/api/v1/dashboard/bootstrap')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.stats.xp).toBe(50);
    expect(dashRes.body.data.capabilities.emailVerification).toBe(false);

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialRefreshCookie);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Reuse detection: replaying the OLD refresh token revokes the token family
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialRefreshCookie);
    expect(replayRes.status).toBe(401);
  });

  it('rejects weak passwords and invalid login credentials', async () => {
    const weakRes = await request(app).post('/api/v1/auth/signup').send({
      email: 'weak@vybe.app',
      username: 'weakuser',
      displayName: 'Weak User',
      password: '123',
    });
    expect(weakRes.status).toBe(400);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'nonexistent@vybe.app',
      password: 'WrongPassword1',
    });
    expect(badLogin.status).toBe(401);
  });
});
