import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  devices: new Map<string, any>(),
  conversations: new Map<string, any>(),
  members: new Map<string, any>(),
  messages: [] as any[],
  stories: new Map<string, any>(),
  polls: new Map<string, any>(),
  pollOptions: new Map<string, any>(),
  pollVotes: [] as any[],
  achievements: new Map<string, any>(),
  userAchievements: [] as any[],
  auditLogs: [] as any[],
  notifications: [] as any[],
};

let seq = 1;
const nextId = (p: string) => `${p}_${seq++}`;

vi.mock('../src/config/database', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $disconnect: vi.fn(async () => undefined),
    $transaction: vi.fn(async (arg: any) => (typeof arg === 'function' ? arg(prismaMock) : Promise.all(arg))),
    user: {
      findFirst: vi.fn(async () => null),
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
          aiConsentGranted: false,
          profile: {
            displayName: data.profile?.create?.displayName || data.username,
            xp: 50,
            level: 1,
            badges: [],
          },
          theme: {
            preset: 'CYBERPUNK',
            unlockedThemes: ['CYBERPUNK'],
          },
          mood: { currentMood: 'CHILL' },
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
      upsert: vi.fn(async ({ create }: any) => ({ id: nextId('dev'), ...create })),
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
    },
    profile: {
      findUnique: vi.fn(async ({ where }: any) => store.users.get(where.userId)?.profile || null),
      update: vi.fn(async ({ where, data }: any) => {
        const u = store.users.get(where.userId);
        if (u?.profile) Object.assign(u.profile, data);
        return u?.profile;
      }),
    },
    userTheme: {
      findUnique: vi.fn(async ({ where }: any) => store.users.get(where.userId)?.theme || null),
      update: vi.fn(async ({ where, data }: any) => {
        const u = store.users.get(where.userId);
        if (u?.theme) Object.assign(u.theme, data);
        return u?.theme;
      }),
    },
    friendship: { findMany: vi.fn(async () => []) },
    friendshipStreak: { findMany: vi.fn(async () => []) },
    conversation: {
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
              lastReadAt: null,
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
      create: vi.fn(async ({ data }: any) => {
        const msg = {
          id: nextId('msg'),
          ...data,
          deletedAt: null,
          createdAt: new Date(),
          sender: store.users.get(data.senderId),
          reactions: [],
          readReceipts: [],
        };
        store.messages.push(msg);
        return msg;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        store.messages.filter((m) => m.conversationId === where.conversationId),
      ),
      findFirst: vi.fn(async ({ where }: any) => {
        const list = store.messages.filter((m) => m.conversationId === where.conversationId);
        return list[list.length - 1] || null;
      }),
    },
    story: {
      create: vi.fn(async ({ data }: any) => {
        const story = {
          id: nextId('st'),
          createdAt: new Date(),
          ...data,
          user: store.users.get(data.userId),
        };
        store.stories.set(story.id, story);
        return story;
      }),
      findMany: vi.fn(async () => Array.from(store.stories.values())),
      findUnique: vi.fn(async ({ where }: any) => store.stories.get(where.id) || null),
      delete: vi.fn(async ({ where }: any) => store.stories.delete(where.id)),
    },
    poll: {
      create: vi.fn(async ({ data }: any) => {
        const pollId = nextId('poll');
        const opts = (data.options?.create || []).map((o: any) => {
          const opt = { id: nextId('opt'), pollId, label: o.label, order: o.order };
          store.pollOptions.set(opt.id, opt);
          return opt;
        });
        const poll = {
          id: pollId,
          conversationId: data.conversationId,
          creatorId: data.creatorId,
          question: data.question,
          allowMultiple: data.allowMultiple,
          createdAt: new Date(),
          creator: store.users.get(data.creatorId),
          options: opts.map((o: any) => ({ ...o, votes: [] })),
        };
        store.polls.set(pollId, poll);
        return poll;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const poll = store.polls.get(where.id);
        if (!poll) return null;
        return {
          ...poll,
          options: poll.options.map((o: any) => ({
            ...o,
            votes: store.pollVotes
              .filter((v) => v.pollId === poll.id && v.optionId === o.id)
              .map((v) => ({ userId: v.userId })),
          })),
        };
      }),
      findMany: vi.fn(async () => Array.from(store.polls.values())),
    },
    pollVote: {
      findUnique: vi.fn(async ({ where }: any) => {
        const k = where.pollId_optionId_userId;
        return (
          store.pollVotes.find(
            (v) => v.pollId === k.pollId && v.optionId === k.optionId && v.userId === k.userId,
          ) || null
        );
      }),
      create: vi.fn(async ({ data }: any) => {
        const v = { id: nextId('pv'), ...data };
        store.pollVotes.push(v);
        return v;
      }),
      delete: vi.fn(async ({ where }: any) => {
        store.pollVotes = store.pollVotes.filter((v) => v.id !== where.id);
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        store.pollVotes = store.pollVotes.filter(
          (v) => !(v.pollId === where.pollId && v.userId === where.userId),
        );
      }),
    },
    achievement: {
      upsert: vi.fn(async ({ where, create }: any) => {
        const existing = store.achievements.get(where.code);
        if (existing) return existing;
        const ach = { id: nextId('ach'), ...create };
        store.achievements.set(where.code, ach);
        return ach;
      }),
    },
    userAchievement: {
      findUnique: vi.fn(async ({ where }: any) =>
        store.userAchievements.find(
          (ua) =>
            ua.userId === where.userId_achievementId.userId &&
            ua.achievementId === where.userId_achievementId.achievementId,
        ) || null,
      ),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => {
        store.userAchievements.push(data);
        return data;
      }),
    },
    auditLog: {
      findFirst: vi.fn(async ({ where }: any) =>
        store.auditLogs.find(
          (l) => l.actorId === where.actorId && l.action === where.action,
        ) || null,
      ),
      create: vi.fn(async ({ data }: any) => {
        const log = { id: nextId('log'), createdAt: new Date(), ...data };
        store.auditLogs.push(log);
        return log;
      }),
    },
    notification: {
      create: vi.fn(async ({ data }: any) => {
        store.notifications.push(data);
        return data;
      }),
    },
  };

  return {
    prisma: prismaMock,
    checkDatabaseHealth: vi.fn(async () => true),
  };
});

import { createApp } from '../src/app';

describe('VYBE Phase 5: Consent-First AI, Stories, Polls & Gamification', () => {
  const app = createApp();

  beforeEach(() => {
    store.users.clear();
    store.sessions.clear();
    store.conversations.clear();
    store.members.clear();
    store.messages = [];
    store.stories.clear();
    store.polls.clear();
    store.pollOptions.clear();
    store.pollVotes = [];
    store.auditLogs = [];
  });

  async function signup(username: string) {
    const res = await request(app).post('/api/v1/auth/signup').send({
      email: `${username}@vybe.app`,
      username,
      displayName: username,
      password: 'VybePassword1',
      rememberMe: true,
    });
    return res.body.data.accessToken as string;
  }

  it('enforces explicit user consent before running AI features', async () => {
    const token = await signup('ai_tester');

    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'AI Space', type: 'ROOM' });
    const roomId = roomRes.body.data.room.id;

    await request(app)
      .post(`/api/v1/conversations/${roomId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'Lets ship phase 5 tonight!' });

    // Blocked without consent
    const blockedRes = await request(app)
      .post(`/api/v1/ai/conversations/${roomId}/missed`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedRes.status).toBe(403);

    // Grant consent
    const consentRes = await request(app)
      .post('/api/v1/ai/consent')
      .set('Authorization', `Bearer ${token}`)
      .send({ granted: true });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.data.consentGranted).toBe(true);

    // Now summary succeeds in local mode
    const missedRes = await request(app)
      .post(`/api/v1/ai/conversations/${roomId}/missed`)
      .set('Authorization', `Bearer ${token}`);
    expect(missedRes.status).toBe(200);
    expect(missedRes.body.data.messageCount).toBe(1);
    expect(missedRes.body.data.provider).toBe('local');

    // Grammar assist works
    const assistRes = await request(app)
      .post('/api/v1/ai/assist')
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'grammar', text: 'i love building vybe' });
    expect(assistRes.status).toBe(200);
    expect(assistRes.body.data.result).toBe('I love building vybe.');
  });

  it('supports 24h stories, live room polls, and once-per-day gamification claims', async () => {
    const token = await signup('social_star');

    // Story creation & listing
    const storyRes = await request(app)
      .post('/api/v1/features/stories')
      .set('Authorization', `Bearer ${token}`)
      .send({ caption: 'Late night synth vibes', moodTag: 'CREATIVE' });
    expect(storyRes.status).toBe(201);

    const storiesList = await request(app)
      .get('/api/v1/features/stories')
      .set('Authorization', `Bearer ${token}`);
    expect(storiesList.status).toBe(200);
    expect(storiesList.body.data.stories).toHaveLength(1);

    // Poll creation & voting
    const roomRes = await request(app)
      .post('/api/v1/conversations/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Poll Arena', type: 'ROOM' });
    const roomId = roomRes.body.data.room.id;

    const pollRes = await request(app)
      .post(`/api/v1/features/conversations/${roomId}/polls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'Next theme?', options: ['Cyberpunk', 'Nature'], allowMultiple: false });
    expect(pollRes.status).toBe(201);
    const poll = pollRes.body.data.poll;

    const voteRes = await request(app)
      .post(`/api/v1/features/polls/${poll.id}/vote`)
      .set('Authorization', `Bearer ${token}`)
      .send({ optionId: poll.options[0].id });
    expect(voteRes.status).toBe(200);
    expect(voteRes.body.data.poll.options[0].votes).toHaveLength(1);

    // Daily reward claim works once per UTC day
    const claim1 = await request(app)
      .post('/api/v1/features/gamification/daily-claim')
      .set('Authorization', `Bearer ${token}`);
    expect(claim1.status).toBe(200);
    expect(claim1.body.data.rewardXp).toBe(25);

    const claim2 = await request(app)
      .post('/api/v1/features/gamification/daily-claim')
      .set('Authorization', `Bearer ${token}`);
    expect(claim2.status).toBe(400);
  });
});
