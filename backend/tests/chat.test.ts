import http from 'http';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const store = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  devices: new Map<string, any>(),
  friendRequests: new Map<string, any>(),
  friendships: new Map<string, any>(),
  streaks: new Map<string, any>(),
  blocked: new Map<string, any>(),
  conversations: new Map<string, any>(),
  members: new Map<string, any>(),
  messages: new Map<string, any>(),
  reactions: new Map<string, any>(),
  readReceipts: new Map<string, any>(),
  notifications: [] as any[],
  loginAttempts: [] as any[],
  auditLogs: [] as any[],
};

let seq = 1;
const nextId = (p: string) => `${p}_${seq++}`;

vi.mock('../src/config/database', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $disconnect: vi.fn(async () => undefined),
    $transaction: vi.fn(async (arg: any) => {
      if (typeof arg === 'function') return arg(prismaMock);
      return Promise.all(arg);
    }),
    user: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const u of store.users.values()) {
          if (where?.status && u.status !== where.status) continue;
          if (where?.username?.equals) {
            const needle = String(where.username.equals);
            const match =
              where.username.mode === 'insensitive'
                ? u.username.toLowerCase() === needle.toLowerCase()
                : u.username === needle;
            if (match) return u;
          }
          if (where?.OR) {
            for (const c of where.OR) {
              if (c.email && u.email === c.email) return u;
              if (c.username && u.username === c.username) return u;
            }
          }
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const out = [];
        for (const u of store.users.values()) {
          if (where?.id?.not && u.id === where.id.not) continue;
          if (where?.status && u.status !== where.status) continue;
          if (where?.profile?.displayName?.equals) {
            const needle = String(where.profile.displayName.equals);
            const dn = u.profile?.displayName || '';
            const match =
              where.profile.displayName.mode === 'insensitive'
                ? dn.toLowerCase() === needle.toLowerCase()
                : dn === needle;
            if (!match) continue;
          }
          if (where?.OR) {
            const orMatch = where.OR.some((c: any) => {
              if (c.username?.contains) {
                const q = String(c.username.contains).toLowerCase();
                return u.username.toLowerCase().includes(q);
              }
              if (c.profile?.displayName?.contains) {
                const q = String(c.profile.displayName.contains).toLowerCase();
                return (u.profile?.displayName || '').toLowerCase().includes(q);
              }
              return false;
            });
            if (!orMatch) continue;
          }
          out.push(u);
        }
        return out;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return store.users.get(where.id) || null;
        if (where?.username) {
          for (const u of store.users.values()) {
            if (u.username === where.username) return u;
          }
        }
        if (where?.email) {
          for (const u of store.users.values()) {
            if (u.email === where.email) return u;
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('usr');
        const user = {
          id,
          email: data.email,
          username: data.username,
          passwordHash: data.passwordHash ?? null,
          role: 'USER',
          status: 'ACTIVE',
          emailVerified: false,
          tokenVersion: 0,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastSeenAt: new Date(),
          profile: {
            displayName: data.profile?.create?.displayName || data.username,
            avatarUrl: null,
            coverUrl: null,
            customStatus: null,
            presenceStatus: 'ONLINE',
            primaryColor: '#7C3AED',
            accentColor: '#06B6D4',
            profileFrame: 'neon-pulse',
            badges: [],
            xp: 50,
            level: 1,
            universePreset: 'aurora-nebula',
          },
          theme: {
            preset: 'CYBERPUNK',
            primaryColor: '#7C3AED',
            accentColor: '#06B6D4',
            bubbleStyle: 'glass-glow',
            backgroundStyle: 'cosmic-grid',
            cursorStyle: 'neon-orb',
            messageAnimation: 'spring-glide',
            soundEnabled: true,
            effectsEnabled: true,
            reducedMotion: false,
            unlockedThemes: ['CYBERPUNK'],
          },
          mood: {
            currentMood: 'CHILL',
            customEmoji: '✨',
            customNote: null,
            autoAdjustTheme: true,
          },
        };
        store.users.set(id, user);
        return user;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const u = store.users.get(where.id);
        if (u) Object.assign(u, data);
        return u;
      }),
    },
    device: {
      upsert: vi.fn(async ({ where, create }: any) => {
        const key = `${where.userId_deviceFingerprint.userId}:${where.userId_deviceFingerprint.deviceFingerprint}`;
        const existing = store.devices.get(key);
        if (existing) return existing;
        const dev = { id: nextId('dev'), ...create };
        store.devices.set(key, dev);
        return dev;
      }),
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
      findUnique: vi.fn(async ({ where }: any) => store.sessions.get(where.id) || null),
    },
    loginAttempt: { create: vi.fn(async ({ data }: any) => data) },
    auditLog: { create: vi.fn(async ({ data }: any) => data) },
    notification: {
      create: vi.fn(async ({ data }: any) => {
        store.notifications.push(data);
        return data;
      }),
      createMany: vi.fn(async ({ data }: any) => {
        store.notifications.push(...data);
        return { count: data.length };
      }),
    },
    blockedUser: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const b of store.blocked.values()) {
          if (where?.OR) {
            for (const c of where.OR) {
              const targetIds = c.blockedId?.in || [c.blockedId];
              const blockerIds = c.blockerId?.in || [c.blockerId];
              if (blockerIds.includes(b.blockerId) && targetIds.includes(b.blockedId)) {
                return b;
              }
            }
          }
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const out = [];
        for (const b of store.blocked.values()) {
          const matchesBlocker = where?.blockerId && b.blockerId === where.blockerId;
          const matchesOr =
            where?.OR &&
            where.OR.some(
              (c: any) =>
                (c.blockerId && b.blockerId === c.blockerId) ||
                (c.blockedId && b.blockedId === c.blockedId),
            );
          if (matchesBlocker || matchesOr || !where) {
            out.push({ ...b, blocked: store.users.get(b.blockedId) || null });
          }
        }
        return out;
      }),
      upsert: vi.fn(async ({ where, create }: any) => {
        const key = `${where.blockerId_blockedId.blockerId}:${where.blockerId_blockedId.blockedId}`;
        const rec = { id: nextId('blk'), createdAt: new Date(), ...create };
        store.blocked.set(key, rec);
        return rec;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        let count = 0;
        for (const [k, b] of store.blocked.entries()) {
          if (b.blockerId === where.blockerId && b.blockedId === where.blockedId) {
            store.blocked.delete(k);
            count++;
          }
        }
        return { count };
      }),
    },
    friendRequest: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return store.friendRequests.get(where.id) || null;
        if (where?.senderId_receiverId) {
          for (const r of store.friendRequests.values()) {
            if (
              r.senderId === where.senderId_receiverId.senderId &&
              r.receiverId === where.senderId_receiverId.receiverId
            ) {
              return r;
            }
          }
        }
        return null;
      }),
      findMany: vi.fn(async () => []),
      upsert: vi.fn(async ({ create }: any) => {
        const rec = { id: nextId('freq'), createdAt: new Date(), ...create };
        store.friendRequests.set(rec.id, rec);
        return rec;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const r = store.friendRequests.get(where.id);
        if (r) Object.assign(r, data);
        return r;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const r of store.friendRequests.values()) {
          if (where?.status && r.status !== where.status) continue;
          if (where?.OR) {
            const ok = where.OR.some(
              (c: any) => r.senderId === c.senderId && r.receiverId === c.receiverId,
            );
            if (!ok) continue;
          }
          Object.assign(r, data);
          count++;
        }
        return { count };
      }),
    },
    friendship: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = `${where.userAId_userBId.userAId}:${where.userAId_userBId.userBId}`;
        return store.friendships.get(key) || null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const out = [];
        for (const f of store.friendships.values()) {
          if (f.userAId === where.OR[0].userAId || f.userBId === where.OR[1].userBId) {
            out.push({
              ...f,
              userA: store.users.get(f.userAId),
              userB: store.users.get(f.userBId),
            });
          }
        }
        return out;
      }),
      upsert: vi.fn(async ({ where, create }: any) => {
        const key = `${where.userAId_userBId.userAId}:${where.userAId_userBId.userBId}`;
        const f = { id: nextId('fr'), ...create };
        store.friendships.set(key, f);
        return f;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        const key = `${where.userAId}:${where.userBId}`;
        const existed = store.friendships.delete(key);
        return { count: existed ? 1 : 0 };
      }),
    },
    friendshipStreak: {
      upsert: vi.fn(async ({ create }: any) => create),
    },
    conversation: {
      findFirst: vi.fn(async () => null),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return store.conversations.get(where.id) || null;
        if (where?.inviteCode) {
          for (const c of store.conversations.values()) {
            if (c.inviteCode === where.inviteCode) return c;
          }
        }
        return null;
      }),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('conv');
        const conv = {
          id,
          type: data.type,
          name: data.name ?? null,
          description: data.description ?? null,
          isPrivate: data.isPrivate ?? true,
          universeTheme: data.universeTheme ?? 'aurora-nebula',
          inviteCode: data.inviteCode ?? null,
          creatorId: data.creatorId ?? null,
          lastMessageAt: data.lastMessageAt ?? new Date(),
        };
        store.conversations.set(id, conv);

        if (data.members?.create) {
          for (const m of data.members.create) {
            const mKey = `${id}:${m.userId}`;
            store.members.set(mKey, {
              id: nextId('mem'),
              conversationId: id,
              userId: m.userId,
              role: m.role || 'MEMBER',
              unreadCount: 0,
              isPinned: false,
              isMuted: false,
              isArchived: false,
            });
          }
        }
        if (data.messages?.create) {
          const msgId = nextId('msg');
          store.messages.set(msgId, {
            id: msgId,
            conversationId: id,
            senderId: data.messages.create.senderId,
            type: data.messages.create.type || 'SYSTEM',
            content: data.messages.create.content,
            clientNonce: null,
            isPinned: false,
            isEdited: false,
            editedAt: null,
            deletedAt: null,
            effectTag: null,
            createdAt: new Date(),
            reactions: [],
            readReceipts: [],
          });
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
        const key = `${where.conversationId_userId.conversationId}:${where.conversationId_userId.userId}`;
        const m = store.members.get(key);
        if (!m) return null;
        return { ...m, conversation: store.conversations.get(m.conversationId) };
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const results = [];
        for (const m of store.members.values()) {
          if (where.userId && m.userId !== where.userId) continue;
          if (where.conversationId && m.conversationId !== where.conversationId) continue;
          const conv = store.conversations.get(m.conversationId);
          const convMembers = Array.from(store.members.values())
            .filter((x) => x.conversationId === m.conversationId)
            .map((x) => ({ ...x, user: store.users.get(x.userId) }));
          results.push({
            ...m,
            conversation: {
              ...conv,
              members: convMembers,
              messages: [],
            },
          });
        }
        return results;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.conversationId_userId.conversationId}:${where.conversationId_userId.userId}`;
        const existing = store.members.get(key);
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        const m = {
          id: nextId('mem'),
          unreadCount: 0,
          isPinned: false,
          isMuted: false,
          isArchived: false,
          ...create,
        };
        store.members.set(key, m);
        return m;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const key = `${where.conversationId_userId.conversationId}:${where.conversationId_userId.userId}`;
        const m = store.members.get(key);
        if (m) Object.assign(m, data);
        return m;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        for (const m of store.members.values()) {
          if (m.conversationId === where.conversationId) {
            if (where.userId?.not && m.userId === where.userId.not) continue;
            if (data.unreadCount?.increment) {
              m.unreadCount += data.unreadCount.increment;
            } else {
              Object.assign(m, data);
            }
          }
        }
        return { count: 1 };
      }),
    },
    message: {
      findUnique: vi.fn(async ({ where }: any) => {
        let msg = null;
        if (where?.id) msg = store.messages.get(where.id) || null;
        if (where?.senderId_clientNonce) {
          for (const m of store.messages.values()) {
            if (
              m.senderId === where.senderId_clientNonce.senderId &&
              m.clientNonce === where.senderId_clientNonce.clientNonce
            ) {
              msg = m;
              break;
            }
          }
        }
        if (!msg) return null;
        return { ...msg, sender: store.users.get(msg.senderId), reactions: [], readReceipts: [] };
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        const list = Array.from(store.messages.values()).filter(
          (m) => m.conversationId === where.conversationId && (!where.id || m.id === where.id),
        );
        return list[list.length - 1] || null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const list = Array.from(store.messages.values())
          .filter((m) => m.conversationId === where.conversationId)
          .map((m) => ({
            ...m,
            sender: store.users.get(m.senderId),
            replyTo: m.replyToId ? store.messages.get(m.replyToId) || null : null,
            reactions: [],
            readReceipts: [],
          }));
        return list.reverse();
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = nextId('msg');
        const msg = {
          id,
          ...data,
          isPinned: false,
          isEdited: false,
          editedAt: null,
          deletedAt: null,
          createdAt: new Date(),
        };
        store.messages.set(id, msg);
        return {
          ...msg,
          sender: store.users.get(msg.senderId),
          replyTo: null,
          reactions: [],
          readReceipts: [],
        };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const m = store.messages.get(where.id);
        if (m) Object.assign(m, data);
        return {
          ...m,
          sender: store.users.get(m.senderId),
          replyTo: null,
          reactions: [],
          readReceipts: [],
        };
      }),
    },
    readReceipt: {
      upsert: vi.fn(async ({ create }: any) => create),
    },
    messageReaction: {
      findUnique: vi.fn(async ({ where }: any) => {
        const k = `${where.messageId_userId_emoji.messageId}:${where.messageId_userId_emoji.userId}:${where.messageId_userId_emoji.emoji}`;
        return store.reactions.get(k) || null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: nextId('rxn'), createdAt: new Date(), ...data };
        store.reactions.set(`${data.messageId}:${data.userId}:${data.emoji}`, rec);
        return rec;
      }),
      delete: vi.fn(async ({ where }: any) => {
        for (const [k, v] of store.reactions.entries()) {
          if (v.id === where.id) store.reactions.delete(k);
        }
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(store.reactions.values()).filter((r) => r.messageId === where.messageId);
      }),
    },
  };

  return {
    prisma: prismaMock,
    checkDatabaseHealth: vi.fn(async () => true),
  };
});

import { createApp } from '../src/app';
import { createSocketServer } from '../src/socket';

describe('VYBE Phase 2: Social, Rooms, Messages & Socket.io', () => {
  const app = createApp();
  let httpServer: http.Server;
  let port: number;

  beforeEach(() => {
    store.users.clear();
    store.sessions.clear();
    store.devices.clear();
    store.friendRequests.clear();
    store.friendships.clear();
    store.blocked.clear();
    store.conversations.clear();
    store.members.clear();
    store.messages.clear();
    store.reactions.clear();
    store.notifications = [];
  });

  afterAll(async () => {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  });

  async function registerUser(username: string) {
    const res = await request(app).post('/api/v1/auth/signup').send({
      email: `${username}@vybe.app`,
      username,
      displayName: username.toUpperCase(),
      password: 'VybePassword1',
      rememberMe: true,
    });
    return {
      user: res.body.data.user,
      token: res.body.data.accessToken as string,
    };
  }

  it('handles friend requests, direct chat creation, room invites, idempotent messaging, and authorization', async () => {
    const alice = await registerUser('alice_vybe');
    const bob = await registerUser('bob_vybe');
    const charlie = await registerUser('charlie_vybe');

    // Alice sends friend request to Bob
    const reqRes = await request(app)
      .post('/api/v1/social/friends/request')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUsername: 'bob_vybe', message: 'Hey Bob!' });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data.request.id;

    // Bob accepts
    const acceptRes = await request(app)
      .post(`/api/v1/social/friends/requests/${requestId}/respond`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ action: 'ACCEPT' });
    expect(acceptRes.status).toBe(200);

    // Alice creates a private room
    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        name: 'Cyber Lounge',
        type: 'ROOM',
        isPrivate: true,
        universeTheme: 'cyber-tokyo',
      });
    expect(roomRes.status).toBe(201);
    const roomId = roomRes.body.data.room.id;
    const inviteCode = roomRes.body.data.room.inviteCode;

    // Charlie (not a member) is blocked from reading or sending messages (403)
    const charlieRead = await request(app)
      .get(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${charlie.token}`);
    expect(charlieRead.status).toBe(403);

    // Bob joins via invite code
    const joinRes = await request(app)
      .post('/api/v1/conversations/rooms/join-code')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ inviteCode });
    expect(joinRes.status).toBe(200);

    // Alice sends a message with clientNonce (idempotent retry check)
    const msg1 = await request(app)
      .post(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Welcome to Cyber Lounge!', clientNonce: 'nonce_abc123' });
    expect(msg1.status).toBe(201);
    expect(msg1.body.data.deduplicated).toBe(false);

    const msgRetry = await request(app)
      .post(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Welcome to Cyber Lounge!', clientNonce: 'nonce_abc123' });
    expect(msgRetry.status).toBe(200);
    expect(msgRetry.body.data.deduplicated).toBe(true);
    expect(msgRetry.body.data.message.id).toBe(msg1.body.data.message.id);

    // Bob cannot edit Alice's message (403)
    const bobEdit = await request(app)
      .patch(`/api/v1/conversations/messages/${msg1.body.data.message.id}`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ content: 'Hijacked' });
    expect(bobEdit.status).toBe(403);

    // Alice edits her own message
    const aliceEdit = await request(app)
      .patch(`/api/v1/conversations/messages/${msg1.body.data.message.id}`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ content: 'Welcome to Cyber Lounge v2!' });
    expect(aliceEdit.status).toBe(200);
    expect(aliceEdit.body.data.message.isEdited).toBe(true);

    // Alice updates room universeTheme
    const uniRes = await request(app)
      .patch(`/api/v1/conversations/${roomId}/preferences`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ universeTheme: 'synthwave-grid' });
    expect(uniRes.status).toBe(200);
    expect(store.conversations.get(roomId).universeTheme).toBe('synthwave-grid');
  });

  it('authenticates Socket.io connections and persists & broadcasts real-time messages', async () => {
    httpServer = http.createServer(app);
    createSocketServer(httpServer);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        port = (httpServer.address() as any).port;
        resolve();
      });
    });

    const alice = await registerUser('socket_alice');
    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ name: 'Socket Orbit', type: 'ROOM', isPrivate: false });
    const roomId = roomRes.body.data.room.id;

    // Unauthenticated socket should fail handshake
    const unauthSocket = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      autoConnect: true,
    });

    await new Promise<void>((resolve) => {
      unauthSocket.on('connect_error', (err) => {
        expect(err.message).toMatch(/Unauthorized/i);
        unauthSocket.close();
        resolve();
      });
    });

    // Authenticated socket sends message via Socket.io and receives ack + broadcast
    const authSocket = ioClient(`http://localhost:${port}`, {
      auth: { token: alice.token },
      transports: ['websocket'],
    });

    const ackResult = await new Promise<any>((resolve) => {
      authSocket.on('connect', () => {
        authSocket.emit(
          'message:send',
          {
            conversationId: roomId,
            content: 'Hello from Socket.io!',
            clientNonce: 'sock_nonce_1',
          },
          (ack: any) => resolve(ack),
        );
      });
    });

    expect(ackResult.ok).toBe(true);
    expect(ackResult.data.message.content).toBe('Hello from Socket.io!');

    // Toggle emoji reaction via Socket.io
    const rxnAck = await new Promise<any>((resolve) => {
      authSocket.emit(
        'reaction:toggle',
        { messageId: ackResult.data.message.id, emoji: '❤️' },
        (ack: any) => resolve(ack),
      );
    });
    expect(rxnAck.ok).toBe(true);
    expect(rxnAck.data.action).toBe('added');
    expect(rxnAck.data.reactions).toHaveLength(1);

    // Toggle same emoji again removes it
    const rxnRemoveAck = await new Promise<any>((resolve) => {
      authSocket.emit(
        'reaction:toggle',
        { messageId: ackResult.data.message.id, emoji: '❤️' },
        (ack: any) => resolve(ack),
      );
    });
    expect(rxnRemoveAck.ok).toBe(true);
    expect(rxnRemoveAck.data.action).toBe('removed');
    expect(rxnRemoveAck.data.reactions).toHaveLength(0);

    authSocket.close();
  });

  it('broadcasts typing indicators and read receipts to authorized room members', async () => {
    if (!httpServer) {
      httpServer = http.createServer(app);
      createSocketServer(httpServer);
      await new Promise<void>((resolve) => {
        httpServer.listen(0, () => {
          port = (httpServer.address() as any).port;
          resolve();
        });
      });
    }

    const alice = await registerUser('type_alice');
    const bob = await registerUser('type_bob');

    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ name: 'Typing Orbit', type: 'ROOM', isPrivate: false });
    const roomId = roomRes.body.data.room.id;

    await request(app)
      .post(`/api/v1/conversations/${roomId}/join`)
      .set('Authorization', `Bearer ${bob.token}`);

    const aliceSock = ioClient(`http://localhost:${port}`, {
      auth: { token: alice.token },
      transports: ['websocket'],
    });
    const bobSock = ioClient(`http://localhost:${port}`, {
      auth: { token: bob.token },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise<void>((r) => aliceSock.on('connect', () => r())),
      new Promise<void>((r) => bobSock.on('connect', () => r())),
    ]);

    const typingPromise = new Promise<any>((resolve) => {
      bobSock.once('typing:update', (payload) => resolve(payload));
    });

    aliceSock.emit('typing:start', { conversationId: roomId });
    const typingPayload = await typingPromise;
    expect(typingPayload.isTyping).toBe(true);
    expect(typingPayload.userId).toBe(alice.user.id);

    const readPromise = new Promise<any>((resolve) => {
      aliceSock.once('conversation:read', (payload) => resolve(payload));
    });
    bobSock.emit('message:read', { conversationId: roomId });
    const readPayload = await readPromise;
    expect(readPayload.conversationId).toBe(roomId);
    expect(readPayload.userId).toBe(bob.user.id);

    aliceSock.close();
    bobSock.close();
  });

  it('supports case-insensitive user search and blocking/unblocking users', async () => {
    const alice = await registerUser('search_alice');
    const bob = await registerUser('search_bob'); // displayName is SEARCH_BOB

    // Search with mixed/capital letters by displayName and @username
    const searchRes = await request(app)
      .get('/api/v1/social/search?q=SEARCH_BOB')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.users).toHaveLength(1);
    expect(searchRes.body.data.users[0].username).toBe('search_bob');
    expect(searchRes.body.data.users[0].relationship).toBe('NONE');

    // Send friend request using capitalized displayName
    const reqRes = await request(app)
      .post('/api/v1/social/friends/request')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUsername: 'SEARCH_BOB' });
    expect(reqRes.status).toBe(201);

    // Block Bob
    const blockRes = await request(app)
      .post('/api/v1/social/block')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUserId: bob.user.id });
    expect(blockRes.status).toBe(200);

    // Blocked user is listed with user details in /social/friends and marked BLOCKED_BY_ME in search
    const listBlockedRes = await request(app)
      .get('/api/v1/social/friends')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(listBlockedRes.status).toBe(200);
    expect(listBlockedRes.body.data.blockedUsers).toHaveLength(1);
    expect(listBlockedRes.body.data.blockedUsers[0].username).toBe('search_bob');

    const searchWhileBlocked = await request(app)
      .get('/api/v1/social/search?q=Search_Bob')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(searchWhileBlocked.status).toBe(200);
    expect(searchWhileBlocked.body.data.users[0].relationship).toBe('BLOCKED_BY_ME');

    // Unblock Bob
    const unblockRes = await request(app)
      .delete(`/api/v1/social/block/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(unblockRes.status).toBe(200);

    const listAfterUnblock = await request(app)
      .get('/api/v1/social/friends')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(listAfterUnblock.body.data.blockedUsers).toHaveLength(0);

    // Can now send friend request again using uppercase @username
    const reqAgain = await request(app)
      .post('/api/v1/social/friends/request')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUsername: '@SEARCH_BOB' });
    expect(reqAgain.status).toBe(201);
  });
});
