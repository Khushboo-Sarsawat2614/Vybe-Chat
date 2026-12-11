import { MoodType } from '@prisma/client';
import { prisma } from '../config/database';
import { emitNotificationToUser, getSocketServer } from '../socket/emitter';
import { sanitizePlainText } from '../utils/crypto';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { verifyConversationMember } from './conversation.service';

export const ACHIEVEMENT_CATALOG = [
  {
    code: 'FIRST_SPARK',
    name: 'First Spark',
    description: 'Entered the VYBE universe and customized your vibe.',
    icon: '✨',
    xpReward: 50,
    rarity: 'common',
  },
  {
    code: 'SOCIAL_CONNECTOR',
    name: 'Social Connector',
    description: 'Connected with friends in your digital constellation.',
    icon: '🤝',
    xpReward: 60,
    rarity: 'rare',
  },
  {
    code: 'UNIVERSE_ARCHITECT',
    name: 'Universe Architect',
    description: 'Launched a custom room or shared poll for your crew.',
    icon: '🌌',
    xpReward: 75,
    rarity: 'epic',
  },
  {
    code: 'STORY_WEAVER',
    name: 'Story Weaver',
    description: 'Shared a mood story with your circle.',
    icon: '🪄',
    xpReward: 40,
    rarity: 'common',
  },
] as const;

const UNLOCKABLE_THEME_REWARDS = ['NEON_PURPLE', 'PASTEL_DREAM', 'NATURE', 'ANIME_INSPIRED'];

export async function unlockAchievement(userId: string, code: string) {
  const spec = ACHIEVEMENT_CATALOG.find((a) => a.code === code);
  if (!spec) return null;

  const achievement = await prisma.achievement.upsert({
    where: { code: spec.code },
    update: {},
    create: {
      code: spec.code,
      name: spec.name,
      description: spec.description,
      icon: spec.icon,
      xpReward: spec.xpReward,
      rarity: spec.rarity,
    },
  });

  const existing = await prisma.userAchievement.findUnique({
    where: { userId_achievementId: { userId, achievementId: achievement.id } },
  });

  if (existing) return null;

  await prisma.$transaction(async (tx) => {
    await tx.userAchievement.create({
      data: { userId, achievementId: achievement.id },
    });

    const profile = await tx.profile.findUnique({
      where: { userId },
      select: { xp: true, badges: true },
    });
    const nextXp = (profile?.xp ?? 0) + spec.xpReward;
    const nextLevel = Math.floor(nextXp / 100) + 1;
    const nextBadges = Array.from(new Set([...(profile?.badges ?? []), spec.code.toLowerCase()]));

    await tx.profile.update({
      where: { userId },
      data: { xp: nextXp, level: nextLevel, badges: nextBadges },
    });

    await tx.notification.create({
      data: {
        recipientId: userId,
        type: 'ACHIEVEMENT',
        title: `Badge Unlocked: ${spec.icon} ${spec.name}`,
        body: `You earned +${spec.xpReward} XP!`,
        link: '/dashboard',
      },
    });
  });

  emitNotificationToUser(userId, {
    type: 'ACHIEVEMENT',
    title: `Badge Unlocked: ${spec.icon} ${spec.name}`,
    body: `You earned +${spec.xpReward} XP!`,
    link: '/dashboard',
  });

  return spec;
}

// ============================================================
// STORIES (24H EPHEMERAL MOOD MOMENTS)
// ============================================================

export async function createStory(
  userId: string,
  input: { caption: string; moodTag?: MoodType; bgGradient: string },
) {
  const story = await prisma.story.create({
    data: {
      userId,
      caption: sanitizePlainText(input.caption),
      moodTag: input.moodTag ?? null,
      bgGradient: input.bgGradient,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, avatarUrl: true } },
        },
      },
    },
  });

  await unlockAchievement(userId, 'STORY_WEAVER').catch(() => undefined);
  return story;
}

export async function listVisibleStories(userId: string) {
  const friendships = await prisma.friendship.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    select: { userAId: true, userBId: true },
  });

  const visibleUserIds = Array.from(
    new Set([userId, ...friendships.map((f) => (f.userAId === userId ? f.userBId : f.userAId))]),
  );

  return prisma.story.findMany({
    where: {
      userId: { in: visibleUserIds },
      expiresAt: { gt: new Date() },
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, avatarUrl: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
}

export async function deleteStory(userId: string, storyId: string) {
  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) throw new NotFoundError('Story not found');
  if (story.userId !== userId) throw new ForbiddenError('You can only delete your own story');
  await prisma.story.delete({ where: { id: storyId } });
}

// ============================================================
// INTERACTIVE IN-CHAT POLLS
// ============================================================

export async function createPoll(
  userId: string,
  conversationId: string,
  input: { question: string; options: string[]; allowMultiple: boolean },
) {
  await verifyConversationMember(userId, conversationId);

  const cleanQuestion = sanitizePlainText(input.question);
  const cleanOptions = input.options.map((o) => sanitizePlainText(o)).filter(Boolean);
  if (cleanOptions.length < 2) {
    throw new BadRequestError('Provide at least two valid poll options');
  }

  const poll = await prisma.$transaction(async (tx) => {
    const createdPoll = await tx.poll.create({
      data: {
        conversationId,
        creatorId: userId,
        question: cleanQuestion,
        allowMultiple: input.allowMultiple,
        options: {
          create: cleanOptions.map((label, idx) => ({ label, order: idx })),
        },
      },
      include: {
        options: { include: { votes: { select: { userId: true } } }, orderBy: { order: 'asc' } },
        creator: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });

    await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: 'POLL',
        content: `📊 Poll: ${cleanQuestion}`,
      },
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });

    return createdPoll;
  });

  await unlockAchievement(userId, 'UNIVERSE_ARCHITECT').catch(() => undefined);
  getSocketServer()?.to(`conversation:${conversationId}`).emit('poll:created', poll);

  return poll;
}

export async function listConversationPolls(userId: string, conversationId: string) {
  await verifyConversationMember(userId, conversationId);
  return prisma.poll.findMany({
    where: { conversationId },
    include: {
      options: { include: { votes: { select: { userId: true } } }, orderBy: { order: 'asc' } },
      creator: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 15,
  });
}

export async function votePoll(userId: string, pollId: string, optionId: string) {
  const poll = await prisma.poll.findUnique({
    where: { id: pollId },
    include: { options: true },
  });

  if (!poll) throw new NotFoundError('Poll not found');
  await verifyConversationMember(userId, poll.conversationId);

  const validOption = poll.options.find((o) => o.id === optionId);
  if (!validOption) throw new BadRequestError('Invalid poll option');

  await prisma.$transaction(async (tx) => {
    const existingVote = await tx.pollVote.findUnique({
      where: {
        pollId_optionId_userId: { pollId, optionId, userId },
      },
    });

    if (existingVote) {
      await tx.pollVote.delete({ where: { id: existingVote.id } });
    } else {
      if (!poll.allowMultiple) {
        await tx.pollVote.deleteMany({ where: { pollId, userId } });
      }
      await tx.pollVote.create({
        data: { pollId, optionId, userId },
      });
    }
  });

  const updatedPoll = await prisma.poll.findUnique({
    where: { id: pollId },
    include: {
      options: { include: { votes: { select: { userId: true } } }, orderBy: { order: 'asc' } },
      creator: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  });

  getSocketServer()
    ?.to(`conversation:${poll.conversationId}`)
    .emit('poll:voted', updatedPoll);

  return updatedPoll;
}

// ============================================================
// GAMIFICATION (MINDFUL XP, STREAKS, BADGES, THEME UNLOCKS)
// ============================================================

function startOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getGamificationOverview(userId: string) {
  const [profile, theme, unlocked, streaks, dailyClaimLog] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { xp: true, level: true, badges: true },
    }),
    prisma.userTheme.findUnique({
      where: { userId },
      select: { unlockedThemes: true },
    }),
    prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
    }),
    prisma.friendshipStreak.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: { select: { id: true, username: true, profile: { select: { displayName: true } } } },
        userB: { select: { id: true, username: true, profile: { select: { displayName: true } } } },
      },
      orderBy: { currentStreak: 'desc' },
      take: 10,
    }),
    prisma.auditLog.findFirst({
      where: {
        actorId: userId,
        action: 'DAILY_REWARD_CLAIM',
        createdAt: { gte: startOfUtcDay() },
      },
    }),
  ]);

  const xp = profile?.xp ?? 50;
  const level = profile?.level ?? 1;
  const unlockedCodes = new Set(unlocked.map((u) => u.achievement.code));

  return {
    xp,
    level,
    nextLevelXp: level * 100,
    canClaimDailyReward: !dailyClaimLog,
    unlockedThemes: theme?.unlockedThemes ?? [],
    unlockedAchievements: unlocked.map((u) => ({
      code: u.achievement.code,
      name: u.achievement.name,
      description: u.achievement.description,
      icon: u.achievement.icon,
      xpReward: u.achievement.xpReward,
      unlockedAt: u.unlockedAt,
    })),
    catalog: ACHIEVEMENT_CATALOG.map((item) => ({
      ...item,
      unlocked: unlockedCodes.has(item.code),
    })),
    streaks: streaks.map((s) => {
      const peer = s.userAId === userId ? s.userB : s.userA;
      return {
        id: s.id,
        peerId: peer.id,
        peerName: peer.profile?.displayName || peer.username,
        peerUsername: peer.username,
        currentStreak: s.currentStreak,
        longestStreak: s.longestStreak,
      };
    }),
  };
}

export async function claimDailyReward(userId: string) {
  const todayStart = startOfUtcDay();
  const alreadyClaimed = await prisma.auditLog.findFirst({
    where: {
      actorId: userId,
      action: 'DAILY_REWARD_CLAIM',
      createdAt: { gte: todayStart },
    },
  });

  if (alreadyClaimed) {
    throw new BadRequestError('Daily reward already claimed today. Come back tomorrow!');
  }

  const rewardXp = 25;

  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.profile.findUnique({
      where: { userId },
      select: { xp: true },
    });
    const nextXp = (profile?.xp ?? 50) + rewardXp;
    const nextLevel = Math.floor(nextXp / 100) + 1;

    await tx.profile.update({
      where: { userId },
      data: { xp: nextXp, level: nextLevel },
    });

    const theme = await tx.userTheme.findUnique({
      where: { userId },
      select: { unlockedThemes: true },
    });
    const currentThemes = theme?.unlockedThemes ?? [];
    const nextUnlock = UNLOCKABLE_THEME_REWARDS.find((t) => !currentThemes.includes(t));
    let newlyUnlockedTheme: string | null = null;

    if (nextUnlock && nextLevel >= 2) {
      newlyUnlockedTheme = nextUnlock;
      await tx.userTheme.update({
        where: { userId },
        data: { unlockedThemes: [...currentThemes, nextUnlock] },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: 'DAILY_REWARD_CLAIM',
        metadata: { rewardXp, nextXp, newlyUnlockedTheme },
      },
    });

    return { rewardXp, xp: nextXp, level: nextLevel, newlyUnlockedTheme };
  });

  return result;
}
