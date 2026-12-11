import { MoodType, PresenceStatus, ThemePreset } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { getOnlineUserIds } from '../config/redis';
import { sanitizePlainText } from '../utils/crypto';
import { NotFoundError } from '../utils/errors';

export async function getDashboardBootstrap(userId: string) {
  const [
    user,
    memberships,
    friendships,
    pendingRequests,
    notifications,
    unreadNotificationCount,
    streaks,
    achievementsCount,
    onlineUserIds,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, theme: true, mood: true },
    }),
    prisma.conversationMember.findMany({
      where: { userId, isArchived: false },
      include: {
        conversation: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    username: true,
                    profile: {
                      select: {
                        displayName: true,
                        avatarUrl: true,
                        presenceStatus: true,
                      },
                    },
                    mood: {
                      select: { currentMood: true, customEmoji: true },
                    },
                  },
                },
              },
            },
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                content: true,
                type: true,
                createdAt: true,
                senderId: true,
              },
            },
          },
        },
      },
      orderBy: [{ isPinned: 'desc' }, { conversation: { lastMessageAt: 'desc' } }],
      take: 20,
    }),
    prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: {
          select: {
            id: true,
            username: true,
            lastSeenAt: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                customStatus: true,
                presenceStatus: true,
                primaryColor: true,
              },
            },
            mood: { select: { currentMood: true, customEmoji: true } },
          },
        },
        userB: {
          select: {
            id: true,
            username: true,
            lastSeenAt: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                customStatus: true,
                presenceStatus: true,
                primaryColor: true,
              },
            },
            mood: { select: { currentMood: true, customEmoji: true } },
          },
        },
      },
      take: 30,
    }),
    prisma.friendRequest.findMany({
      where: { receiverId: userId, status: 'PENDING' },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    prisma.notification.count({
      where: { recipientId: userId, isRead: false },
    }),
    prisma.friendshipStreak.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      orderBy: { currentStreak: 'desc' },
      take: 5,
    }),
    prisma.userAchievement.count({ where: { userId } }),
    getOnlineUserIds(),
  ]);

  if (!user) throw new NotFoundError('User not found');

  const onlineSet = new Set(onlineUserIds);
  const friends = friendships.map((f) => {
    const friend = f.userAId === userId ? f.userB : f.userA;
    const isOnline =
      onlineSet.has(friend.id) ||
      (friend.profile?.presenceStatus !== 'OFFLINE' &&
        friend.profile?.presenceStatus !== 'INVISIBLE');
    return {
      id: friend.id,
      username: friend.username,
      displayName: friend.profile?.displayName || friend.username,
      avatarUrl: friend.profile?.avatarUrl || null,
      customStatus: friend.profile?.customStatus || null,
      presenceStatus: isOnline ? friend.profile?.presenceStatus || 'ONLINE' : 'OFFLINE',
      mood: friend.mood?.currentMood || 'CHILL',
      moodEmoji: friend.mood?.customEmoji || '✨',
      isOnline,
    };
  });

  const totalUnreadMessages = memberships.reduce((sum, m) => sum + m.unreadCount, 0);

  return {
    stats: {
      totalFriends: friends.length,
      onlineFriendsCount: friends.filter((f) => f.isOnline).length,
      unreadMessages: totalUnreadMessages,
      unreadNotifications: unreadNotificationCount,
      pendingFriendRequests: pendingRequests.length,
      topStreak: streaks[0]?.currentStreak ?? 0,
      achievementsCount,
      xp: user.profile?.xp ?? 0,
      level: user.profile?.level ?? 1,
    },
    recentConversations: memberships.map((m) => {
      const otherMembers = m.conversation.members
        .filter((cm) => cm.userId !== userId)
        .map((cm) => ({
          id: cm.user.id,
          username: cm.user.username,
          displayName: cm.user.profile?.displayName || cm.user.username,
          avatarUrl: cm.user.profile?.avatarUrl || null,
          isOnline: onlineSet.has(cm.user.id),
          moodEmoji: cm.user.mood?.customEmoji || '✨',
        }));

      return {
        id: m.conversation.id,
        type: m.conversation.type,
        name:
          m.conversation.name ||
          otherMembers.map((o) => o.displayName).join(', ') ||
          'Direct Space',
        universeTheme: m.conversation.universeTheme,
        unreadCount: m.unreadCount,
        isPinned: m.isPinned,
        isMuted: m.isMuted,
        lastMessage: m.conversation.messages[0] || null,
        participants: otherMembers,
      };
    }),
    onlineFriends: friends.filter((f) => f.isOnline),
    friends,
    friendRequests: pendingRequests.map((req) => ({
      id: req.id,
      message: req.message,
      createdAt: req.createdAt,
      sender: {
        id: req.sender.id,
        username: req.sender.username,
        displayName: req.sender.profile?.displayName || req.sender.username,
        avatarUrl: req.sender.profile?.avatarUrl || null,
      },
    })),
    notifications,
    capabilities: {
      emailVerification: env.smtpEnabled,
    },
  };
}

export async function updateUserTheme(
  userId: string,
  input: {
    preset?: ThemePreset;
    primaryColor?: string;
    accentColor?: string;
    bubbleStyle?: string;
    backgroundStyle?: string;
    cursorStyle?: string;
    messageAnimation?: string;
    soundEnabled?: boolean;
    notificationSound?: string;
    effectsEnabled?: boolean;
    reducedMotion?: boolean;
  },
) {
  return prisma.userTheme.upsert({
    where: { userId },
    update: input,
    create: { userId, ...input },
  });
}

export async function updateUserMood(
  userId: string,
  input: {
    currentMood: MoodType;
    customEmoji?: string;
    customNote?: string;
    autoAdjustTheme?: boolean;
  },
) {
  const sanitizedNote = input.customNote !== undefined ? sanitizePlainText(input.customNote) : undefined;
  return prisma.userMood.upsert({
    where: { userId },
    update: {
      currentMood: input.currentMood,
      ...(input.customEmoji !== undefined ? { customEmoji: input.customEmoji } : {}),
      ...(sanitizedNote !== undefined ? { customNote: sanitizedNote } : {}),
      ...(input.autoAdjustTheme !== undefined ? { autoAdjustTheme: input.autoAdjustTheme } : {}),
    },
    create: {
      userId,
      currentMood: input.currentMood,
      customEmoji: input.customEmoji ?? '✨',
      customNote: sanitizedNote,
      autoAdjustTheme: input.autoAdjustTheme ?? true,
    },
  });
}

export async function updateUserProfile(
  userId: string,
  input: {
    displayName?: string;
    bio?: string;
    customStatus?: string;
    presenceStatus?: PresenceStatus;
    primaryColor?: string;
    accentColor?: string;
    profileFrame?: string;
    universePreset?: string;
  },
) {
  return prisma.profile.update({
    where: { userId },
    data: {
      ...(input.displayName ? { displayName: sanitizePlainText(input.displayName) } : {}),
      ...(input.bio !== undefined ? { bio: sanitizePlainText(input.bio) } : {}),
      ...(input.customStatus !== undefined
        ? { customStatus: sanitizePlainText(input.customStatus) }
        : {}),
      ...(input.presenceStatus ? { presenceStatus: input.presenceStatus } : {}),
      ...(input.primaryColor ? { primaryColor: input.primaryColor } : {}),
      ...(input.accentColor ? { accentColor: input.accentColor } : {}),
      ...(input.profileFrame ? { profileFrame: input.profileFrame } : {}),
      ...(input.universePreset ? { universePreset: input.universePreset } : {}),
    },
  });
}

export async function markNotificationsRead(userId: string, notificationId?: string) {
  if (notificationId) {
    await prisma.notification.updateMany({
      where: { id: notificationId, recipientId: userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return;
  }

  await prisma.notification.updateMany({
    where: { recipientId: userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function searchDirectory(userId: string, query: string) {
  const q = sanitizePlainText(query).replace(/^@+/, '').trim();
  if (!q) return { users: [], conversations: [] };

  const [users, conversations] = await Promise.all([
    prisma.user.findMany({
      where: {
        id: { not: userId },
        status: 'ACTIVE',
        OR: [
          { username: { contains: q, mode: 'insensitive' } },
          { profile: { displayName: { contains: q, mode: 'insensitive' } } },
        ],
      },
      select: {
        id: true,
        username: true,
        profile: {
          select: {
            displayName: true,
            avatarUrl: true,
            customStatus: true,
            presenceStatus: true,
          },
        },
        mood: { select: { currentMood: true, customEmoji: true } },
      },
      take: 8,
    }),
    prisma.conversation.findMany({
      where: {
        members: { some: { userId } },
        name: { contains: q, mode: 'insensitive' },
      },
      select: {
        id: true,
        name: true,
        type: true,
        universeTheme: true,
      },
      take: 8,
    }),
  ]);

  return { users, conversations };
}
