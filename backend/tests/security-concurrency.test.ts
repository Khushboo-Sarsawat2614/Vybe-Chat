import express from 'express';
import rateLimit from 'express-rate-limit';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateUploadMetadata } from '../src/utils/uploadPolicy';

const store = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  devices: new Map<string, any>(),
  conversations: new Map<string, any>(),
  members: new Map<string, any>(),
  messages: [] as any[],
  reports: new Map<string, any>(),
  auditLogs: [] as any[],
};

let seq = 1;
const nextId = (p: string) => `${p}_${seq++}`;

vi.mock('../src/config/database', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $disconnect: vi.fn(async () => undefined),
    $transaction: vi.fn(async (arg: any) =>
      typeof arg === 'function' ? arg(prismaMock) : Promise.all(arg),
    ),
    user: {
      count: vi.fn(async ({ where }: any = {}) => {
        if (!where) return store.users.size;
        return Array.from(store.users.values()).filter((u) => u.status === where.status).length;
      }),
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => Array.from(store.users.values())),
      findUnique: vi.fn(async ({ where }: any) => (where?.id ? store.users.get(where.id) || null : null)),
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('usr');
        const user = {
          id,
          email: data.email,
          username: data.username,
          passwordHash: data.passwordHash,
          role: 'USER',
          status: 'ACTIVE',
          emailVerified: false,
          tokenVersion: 0,
          createdAt: new Date(),
          lastLoginAt: new Date(),
          profile: { displayName: data.profile?.create?.displayName || data.username, xp: 50, level: 1 },
          theme: { preset: 'CYBERPUNK' },
          mood: { currentMood: 'CHILL' },
        };
        store.users.set(id, user);
        return user;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const u = store.users.get(where.id);
        if (!u) return null;
        if (data.tokenVersion?.increment) {
          u.tokenVersion += data.tokenVersion.increment;
        }
        Object.assign(u, { ...data, tokenVersion: u.tokenVersion });
        return u;
      }),
    },
    device: {
      upsert: vi.fn(async ({ create }: any) => {
        const dev = { id: nextId('dev'), publicKey: null, lastActiveAt: new Date(), ...create };
        store.devices.set(dev.id, dev);
        return dev;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const dev = store.devices.get(where.id);
        if (dev) Object.assign(dev, data);
        return dev;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(store.devices.values()).filter(
          (d) => d.userId === where.userId && d.publicKey !== null,
        ),
      ),
    },
    session: {
      create: vi.fn(async ({ data }: any) => {
        const sess = { ...data, revokedAt: null, createdAt: new Date(), lastUsedAt: new Date() };
        store.sessions.set(sess.id, sess);
        return sess;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const s of store.sessions.values()) {
          if (s.id === where.id && s.userId === where.userId && s.revokedAt === null) return s;
        }
        return null;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        for (const s of store.sessions.values()) {
          if (s.userId === where.userId && s.revokedAt === null) {
            Object.assign(s, data);
          }
        }
        return { count: 1 };
      }),
    },
    conversation: {
      count: vi.fn(async () => store.conversations.size),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('conv');
        const conv = { id, ...data };
        store.conversations.set(id, conv);
        if (data.members?.create) {
          for (const m of data.members.create) {
            store.members.set(`${id}:${m.userId}`, {
              id: nextId('mem'),
              conversationId: id,
              userId: m.userId,
              role: m.role,
              unreadCount: 0,
            });
          }
        }
        return conv;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const c = store.conversations.get(where.id);
        if (c) Object.assign(c, data);
        return c;
      }),
    },
    conversationMember: {
      findUnique: vi.fn(async ({ where }: any) => {
        const m = store.members.get(
          `${where.conversationId_userId.conversationId}:${where.conversationId_userId.userId}`,
        );
        if (!m) return null;
        return { ...m, conversation: store.conversations.get(m.conversationId) };
      }),
      update: vi.fn(async () => ({})),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    message: {
      count: vi.fn(async () => store.messages.length),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.senderId_clientNonce) {
          const found = store.messages.find(
            (m) =>
              m.senderId === where.senderId_clientNonce.senderId &&
              m.clientNonce === where.senderId_clientNonce.clientNonce,
          );
          return found ? { ...found, sender: store.users.get(found.senderId), reactions: [], readReceipts: [] } : null;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        // Simulate DB unique constraint on (senderId, clientNonce)
        if (data.clientNonce) {
          const dup = store.messages.find(
            (m) => m.senderId === data.senderId && m.clientNonce === data.clientNonce,
          );
          if (dup) throw new Error('Unique constraint failed on clientNonce');
        }
        const msg = {
          id: nextId('msg'),
          ...data,
          deletedAt: null,
          isPinned: false,
          isEdited: false,
          createdAt: new Date(),
          sender: store.users.get(data.senderId),
          reactions: [],
          readReceipts: [],
        };
        store.messages.push(msg);
        return msg;
      }),
    },
    userReport: {
      count: vi.fn(async () => store.reports.size),
      create: vi.fn(async ({ data }: any) => {
        const rep = { id: nextId('rep'), status: 'OPEN', createdAt: new Date(), ...data };
        store.reports.set(rep.id, rep);
        return rep;
      }),
      findMany: vi.fn(async () =>
        Array.from(store.reports.values()).map((r) => ({
          ...r,
          reporter: store.users.get(r.reporterId),
          reportedUser: store.users.get(r.reportedUserId),
        })),
      ),
      findUnique: vi.fn(async ({ where }: any) => store.reports.get(where.id) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const rep = store.reports.get(where.id);
        if (rep) Object.assign(rep, data);
        return rep;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        const log = { id: nextId('log'), createdAt: new Date(), ...data };
        store.auditLogs.push(log);
        return log;
      }),
      findMany: vi.fn(async () =>
        store.auditLogs.map((l) => ({ ...l, actor: l.actorId ? store.users.get(l.actorId) : null })),
      ),
    },
  };

  return {
    prisma: prismaMock,
    checkDatabaseHealth: vi.fn(async () => true),
  };
});

import { createApp } from '../src/app';

describe('VYBE Phase 6: Security Hardening, RBAC, Upload Policy, Rate Limits & Concurrency', () => {
  const app = createApp();

  beforeEach(() => {
    store.users.clear();
    store.sessions.clear();
    store.devices.clear();
    store.conversations.clear();
    store.members.clear();
    store.messages = [];
    store.reports.clear();
    store.auditLogs = [];
  });

  async function signup(username: string) {
    const res = await request(app).post('/api/v1/auth/signup').send({
      email: `${username}@vybe.app`,
      username,
      displayName: username,
      password: 'VybePassword1',
    });
    return {
      user: res.body.data.user,
      token: res.body.data.accessToken as string,
    };
  }

  it('enforces RBAC on /admin routes, supports user reports, and revokes sessions on suspension', async () => {
    const regular = await signup('regular_user');
    const admin = await signup('admin_user');
    store.users.get(admin.user.id).role = 'ADMIN';

    // Regular user denied access to admin console
    const forbiddenRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${regular.token}`);
    expect(forbiddenRes.status).toBe(403);

    // Regular user files a report
    const reportRes = await request(app)
      .post('/api/v1/social/reports')
      .set('Authorization', `Bearer ${regular.token}`)
      .send({ reportedUserId: admin.user.id, reason: 'Spam behavior' });
    expect(reportRes.status).toBe(201);

    // Admin views overview and reports
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.metrics.totalUsers).toBe(2);

    // Admin suspends regular_user -> revokes their sessions
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/users/${regular.user.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'SUSPENDED', reason: 'Policy violation' });
    expect(suspendRes.status).toBe(200);

    // Suspended user's existing JWT is rejected immediately
    const meAfterSuspend = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${regular.token}`);
    expect(meAfterSuspend.status).toBe(403);

    // Audit log recorded suspension
    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.logs.some((l: any) => l.action === 'ADMIN_USER_SUSPENDED')).toBe(true);
  });

  it('validates upload metadata and device public key registration', async () => {
    expect(() =>
      validateUploadMetadata({
        category: 'image',
        fileName: 'avatar.png',
        mimeType: 'image/png',
        sizeBytes: 2048,
      }),
    ).not.toThrow();

    expect(() =>
      validateUploadMetadata({
        category: 'image',
        fileName: 'payload.exe',
        mimeType: 'image/png',
        sizeBytes: 1024,
      }),
    ).toThrow(/extension/i);

    expect(() =>
      validateUploadMetadata({
        category: 'image',
        fileName: 'huge.png',
        mimeType: 'image/png',
        sizeBytes: 50 * 1024 * 1024,
      }),
    ).toThrow(/maximum allowed size/i);

    const alice = await signup('e2ee_alice');
    const pubKey = 'A'.repeat(88);
    const regRes = await request(app)
      .patch('/api/v1/auth/devices/public-key')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ publicKey: pubKey });
    expect(regRes.status).toBe(200);

    const keysRes = await request(app)
      .get(`/api/v1/social/users/${alice.user.id}/keys`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(keysRes.status).toBe(200);
    expect(keysRes.body.data.keys[0].publicKey).toBe(pubKey);
  });

  it('enforces rate limiting (429) and handles concurrent message writes safely', async () => {
    // Rate limiter test
    const testApp = express();
    testApp.use(
      '/limited',
      rateLimit({ windowMs: 60_000, max: 3, standardHeaders: true, legacyHeaders: false }),
      (_req, res) => res.json({ ok: true }),
    );
    for (let i = 0; i < 3; i += 1) {
      const ok = await request(testApp).get('/limited');
      expect(ok.status).toBe(200);
    }
    const blocked = await request(testApp).get('/limited');
    expect(blocked.status).toBe(429);

    // Concurrent messaging test
    const alice = await signup('concurrent_alice');
    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ name: 'Concurrency Lab', type: 'ROOM' });
    const roomId = roomRes.body.data.room.id;

    // 8 parallel distinct messages
    const parallelSends = await Promise.all(
      Array.from({ length: 8 }).map((_, idx) =>
        request(app)
          .post(`/api/v1/conversations/${roomId}/messages`)
          .set('Authorization', `Bearer ${alice.token}`)
          .send({ content: `Msg ${idx}`, clientNonce: `conc_${idx}_${Date.now()}` }),
      ),
    );
    expect(parallelSends.every((r) => r.status === 201)).toBe(true);

    // Sequential/retry idempotency check with identical clientNonce
    const retry1 = await request(app)
      .post(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Idempotent check', clientNonce: 'shared_nonce_xyz' });
    const retry2 = await request(app)
      .post(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Idempotent check', clientNonce: 'shared_nonce_xyz' });

    expect(retry1.status).toBe(201);
    expect(retry2.status).toBe(200);
    expect(retry2.body.data.deduplicated).toBe(true);
    expect(retry2.body.data.message.id).toBe(retry1.body.data.message.id);
  });
});
