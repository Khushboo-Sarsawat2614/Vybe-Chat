import { prisma } from '../config/database';
import { getOnlineUserIds } from '../config/redis';
import { emitNotificationToUser } from '../socket/emitter';
import { sanitizePlainText } from '../utils/crypto';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';

function canonicalPair(userId1: string, userId2: string): [string, string] {
  return userId1 < userId2 ? [userId1, userId2] : [userId2, userId1];
}

export async function listFriendsAndRequests(userId: string) {
  const [friendships, incoming, outgoing, blocked, onlineIds] = await Promise.all([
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
    }),
    prisma.friendRequest.findMany({
      where: { receiverId: userId, status: 'PENDING' },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true, customStatus: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.friendRequest.findMany({
      where: { senderId: userId, status: 'PENDING' },
      include: {
        receiver: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.blockedUser.findMany({
      where: { blockerId: userId },
      include: {
        blocked: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    getOnlineUserIds(),
  ]);

  const onlineSet = new Set(onlineIds);

  const friends = friendships.map((f) => {
    const peer = f.userAId === userId ? f.userB : f.userA;
    const isOnline =
      onlineSet.has(peer.id) ||
      (peer.profile?.presenceStatus !== 'OFFLINE' && peer.profile?.presenceStatus !== 'INVISIBLE');
    return {
      id: peer.id,
      username: peer.username,
      displayName: peer.profile?.displayName || peer.username,
      avatarUrl: peer.profile?.avatarUrl || null,
      customStatus: peer.profile?.customStatus || null,
      presenceStatus: isOnline ? peer.profile?.presenceStatus || 'ONLINE' : 'OFFLINE',
      mood: peer.mood?.currentMood || 'CHILL',
      moodEmoji: peer.mood?.customEmoji || '✨',
      lastSeenAt: peer.lastSeenAt,
      isOnline,
    };
  });

  return {
    friends,
    incomingRequests: incoming.map((r) => ({
      id: r.id,
      message: r.message,
      createdAt: r.createdAt,
      sender: {
        id: r.sender.id,
        username: r.sender.username,
        displayName: r.sender.profile?.displayName || r.sender.username,
        avatarUrl: r.sender.profile?.avatarUrl || null,
        customStatus: r.sender.profile?.customStatus || null,
      },
    })),
    outgoingRequests: outgoing.map((r) => ({
      id: r.id,
      message: r.message,
      createdAt: r.createdAt,
      receiver: {
        id: r.receiver.id,
        username: r.receiver.username,
        displayName: r.receiver.profile?.displayName || r.receiver.username,
        avatarUrl: r.receiver.profile?.avatarUrl || null,
      },
    })),
    blockedUserIds: blocked.map((b) => b.blockedId),
    blockedUsers: blocked.map((b) => ({
      id: b.blocked?.id ?? b.blockedId,
      username: b.blocked?.username ?? '',
      displayName: b.blocked?.profile?.displayName || b.blocked?.username || 'Unknown User',
      avatarUrl: b.blocked?.profile?.avatarUrl || null,
      blockedAt: b.createdAt,
    })),
  };
}

export async function searchUsers(userId: string, query: string) {
  const q = sanitizePlainText(query).replace(/^@+/, '').trim();
  if (!q) return [];

  const [users, friendships, pendingRequests, blocks] = await Promise.all([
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
          },
        },
        mood: { select: { customEmoji: true } },
      },
      orderBy: { username: 'asc' },
      take: 12,
    }),
    prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      select: { userAId: true, userBId: true },
    }),
    prisma.friendRequest.findMany({
      where: {
        status: 'PENDING',
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      select: { id: true, senderId: true, receiverId: true },
    }),
    prisma.blockedUser.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const friendIds = new Set(
    friendships.map((f) => (f.userAId === userId ? f.userBId : f.userAId)),
  );
  const outgoingMap = new Map<string, string>();
  const incomingMap = new Map<string, string>();
  for (const r of pendingRequests) {
    if (r.senderId === userId) outgoingMap.set(r.receiverId, r.id);
    if (r.receiverId === userId) incomingMap.set(r.senderId, r.id);
  }
  const blockedByMe = new Set(blocks.filter((b) => b.blockerId === userId).map((b) => b.blockedId));
  const blockedMe = new Set(blocks.filter((b) => b.blockedId === userId).map((b) => b.blockerId));

  return users
    .filter((u) => !blockedMe.has(u.id))
    .map((u) => {
      let relationship:
        | 'NONE'
        | 'FRIEND'
        | 'OUTGOING_PENDING'
        | 'INCOMING_PENDING'
        | 'BLOCKED_BY_ME' = 'NONE';
      let requestId: string | null = null;

      if (blockedByMe.has(u.id)) {
        relationship = 'BLOCKED_BY_ME';
      } else if (friendIds.has(u.id)) {
        relationship = 'FRIEND';
      } else if (incomingMap.has(u.id)) {
        relationship = 'INCOMING_PENDING';
        requestId = incomingMap.get(u.id) || null;
      } else if (outgoingMap.has(u.id)) {
        relationship = 'OUTGOING_PENDING';
        requestId = outgoingMap.get(u.id) || null;
      }

      return {
        id: u.id,
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        avatarUrl: u.profile?.avatarUrl || null,
        customStatus: u.profile?.customStatus || null,
        moodEmoji: u.mood?.customEmoji || '✨',
        relationship,
        requestId,
      };
    });
}

export async function sendFriendRequest(
  senderId: string,
  targetUsername: string,
  message?: string,
) {
  const cleanInput = targetUsername.trim().replace(/^@+/, '');
  if (!cleanInput) {
    throw new BadRequestError('Please enter a username or display name');
  }

  let target = await prisma.user.findFirst({
    where: {
      username: { equals: cleanInput, mode: 'insensitive' },
      status: 'ACTIVE',
    },
    select: {
      id: true,
      username: true,
      status: true,
      profile: { select: { displayName: true } },
    },
  });

  if (!target) {
    const displayNameMatches = await prisma.user.findMany({
      where: {
        id: { not: senderId },
        status: 'ACTIVE',
        profile: { displayName: { equals: cleanInput, mode: 'insensitive' } },
      },
      select: {
        id: true,
        username: true,
        status: true,
        profile: { select: { displayName: true } },
      },
      take: 2,
    });
    if (displayNameMatches.length === 1) {
      target = displayNameMatches[0];
    } else if (displayNameMatches.length > 1) {
      throw new ConflictError(
        'Multiple users match that name. Please pick one from search results or use their @username.',
      );
    }
  }

  if (!target || target.status !== 'ACTIVE') {
    throw new NotFoundError('User not found');
  }
  if (target.id === senderId) {
    throw new BadRequestError('You cannot send a friend request to yourself');
  }

  const blockExists = await prisma.blockedUser.findFirst({
    where: {
      OR: [
        { blockerId: senderId, blockedId: target.id },
        { blockerId: target.id, blockedId: senderId },
      ],
    },
  });
  if (blockExists) {
    if (blockExists.blockerId === senderId) {
      throw new ForbiddenError('You blocked this user. Unblock them first to connect.');
    }
    throw new ForbiddenError('Cannot connect with this user');
  }

  const [userAId, userBId] = canonicalPair(senderId, target.id);
  const existingFriend = await prisma.friendship.findUnique({
    where: { userAId_userBId: { userAId, userBId } },
  });
  if (existingFriend) {
    throw new ConflictError('You are already friends');
  }

  // If target already sent a request to sender, auto-accept!
  const reversePending = await prisma.friendRequest.findUnique({
    where: { senderId_receiverId: { senderId: target.id, receiverId: senderId } },
  });
  if (reversePending && reversePending.status === 'PENDING') {
    return respondToFriendRequest(senderId, reversePending.id, 'ACCEPT');
  }

  const cleanMessage = message ? sanitizePlainText(message) : undefined;

  const requestRecord = await prisma.$transaction(async (tx) => {
    const req = await tx.friendRequest.upsert({
      where: { senderId_receiverId: { senderId, receiverId: target.id } },
      update: { status: 'PENDING', message: cleanMessage },
      create: {
        senderId,
        receiverId: target.id,
        status: 'PENDING',
        message: cleanMessage,
      },
    });

    await tx.notification.create({
      data: {
        recipientId: target.id,
        actorId: senderId,
        type: 'FRIEND_REQUEST',
        title: 'New Friend Request',
        body: cleanMessage || 'Sent you a friend request on VYBE',
        link: '/chat',
      },
    });

    return req;
  });

  emitNotificationToUser(target.id, {
    type: 'FRIEND_REQUEST',
    title: 'New Friend Request',
    body: cleanMessage || 'Sent you a friend request on VYBE',
    link: '/chat',
  });

  return requestRecord;
}

export async function respondToFriendRequest(
  userId: string,
  requestId: string,
  action: 'ACCEPT' | 'DECLINE',
) {
  const reqRecord = await prisma.friendRequest.findUnique({
    where: { id: requestId },
  });

  if (!reqRecord || reqRecord.receiverId !== userId) {
    throw new NotFoundError('Friend request not found');
  }
  if (reqRecord.status !== 'PENDING') {
    throw new BadRequestError('Friend request has already been handled');
  }

  if (action === 'DECLINE') {
    return prisma.friendRequest.update({
      where: { id: requestId },
      data: { status: 'DECLINED' },
    });
  }

  const [userAId, userBId] = canonicalPair(reqRecord.senderId, reqRecord.receiverId);

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.friendRequest.update({
      where: { id: requestId },
      data: { status: 'ACCEPTED' },
    });

    await tx.friendship.upsert({
      where: { userAId_userBId: { userAId, userBId } },
      update: {},
      create: { userAId, userBId },
    });

    await tx.friendshipStreak.upsert({
      where: { userAId_userBId: { userAId, userBId } },
      update: {},
      create: { userAId, userBId, currentStreak: 1, longestStreak: 1, lastActiveDay: new Date() },
    });

    await tx.notification.create({
      data: {
        recipientId: reqRecord.senderId,
        actorId: userId,
        type: 'FRIEND_ACCEPTED',
        title: 'Friend Request Accepted',
        body: 'You are now connected! Start a conversation in your universe.',
        link: '/chat',
      },
    });

    return updated;
  });

  emitNotificationToUser(reqRecord.senderId, {
    type: 'FRIEND_ACCEPTED',
    title: 'Friend Request Accepted',
    body: 'You are now connected! Start a conversation in your universe.',
    link: '/chat',
  });

  return result;
}

export async function cancelFriendRequest(userId: string, requestId: string) {
  const reqRecord = await prisma.friendRequest.findUnique({
    where: { id: requestId },
  });
  if (!reqRecord || reqRecord.senderId !== userId) {
    throw new NotFoundError('Friend request not found');
  }
  await prisma.friendRequest.update({
    where: { id: requestId },
    data: { status: 'CANCELLED' },
  });
}

export async function removeFriend(userId: string, targetUserId: string) {
  const [userAId, userBId] = canonicalPair(userId, targetUserId);
  await prisma.friendship.deleteMany({
    where: { userAId, userBId },
  });
}

export async function blockUser(blockerId: string, blockedId: string, reason?: string) {
  if (blockerId === blockedId) {
    throw new BadRequestError('You cannot block yourself');
  }
  const [userAId, userBId] = canonicalPair(blockerId, blockedId);
  await prisma.$transaction([
    prisma.blockedUser.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      update: { reason: reason ? sanitizePlainText(reason) : undefined },
      create: {
        blockerId,
        blockedId,
        reason: reason ? sanitizePlainText(reason) : undefined,
      },
    }),
    prisma.friendship.deleteMany({ where: { userAId, userBId } }),
    prisma.friendRequest.updateMany({
      where: {
        status: 'PENDING',
        OR: [
          { senderId: blockerId, receiverId: blockedId },
          { senderId: blockedId, receiverId: blockerId },
        ],
      },
      data: { status: 'CANCELLED' },
    }),
  ]);
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await prisma.blockedUser.deleteMany({
    where: { blockerId, blockedId },
  });
}
