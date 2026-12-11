import crypto from 'crypto';
import { prisma } from '../config/database';
import { getOnlineUserIds } from '../config/redis';
import { emitNotificationToUser } from '../socket/emitter';
import { sanitizePlainText } from '../utils/crypto';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';

const MEMBER_USER_SELECT = {
  id: true,
  username: true,
  lastSeenAt: true,
  profile: {
    select: {
      displayName: true,
      avatarUrl: true,
      presenceStatus: true,
      customStatus: true,
      primaryColor: true,
      accentColor: true,
    },
  },
  mood: {
    select: {
      currentMood: true,
      customEmoji: true,
    },
  },
} as const;

export async function verifyConversationMember(userId: string, conversationId: string) {
  const member = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId, userId },
    },
    include: {
      conversation: true,
    },
  });

  if (!member) {
    throw new ForbiddenError('You are not a member of this conversation');
  }
  return member;
}

export async function listUserConversations(
  userId: string,
  filter: 'all' | 'pinned' | 'archived' = 'all',
) {
  const [memberships, onlineIds] = await Promise.all([
    prisma.conversationMember.findMany({
      where: {
        userId,
        ...(filter === 'archived'
          ? { isArchived: true }
          : filter === 'pinned'
            ? { isArchived: false, isPinned: true }
            : { isArchived: false }),
      },
      include: {
        conversation: {
          include: {
            members: {
              include: {
                user: { select: MEMBER_USER_SELECT },
              },
            },
            messages: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                content: true,
                type: true,
                senderId: true,
                createdAt: true,
                isEdited: true,
              },
            },
          },
        },
      },
      orderBy: [{ isPinned: 'desc' }, { conversation: { lastMessageAt: 'desc' } }],
    }),
    getOnlineUserIds(),
  ]);

  const onlineSet = new Set(onlineIds);

  return memberships.map((m) => {
    const participants = m.conversation.members.map((cm) => {
      const isOnline =
        onlineSet.has(cm.user.id) ||
        (cm.user.profile?.presenceStatus !== 'OFFLINE' &&
          cm.user.profile?.presenceStatus !== 'INVISIBLE');
      return {
        id: cm.user.id,
        username: cm.user.username,
        displayName: cm.user.profile?.displayName || cm.user.username,
        avatarUrl: cm.user.profile?.avatarUrl || null,
        customStatus: cm.user.profile?.customStatus || null,
        role: cm.role,
        mood: cm.user.mood?.currentMood || 'CHILL',
        moodEmoji: cm.user.mood?.customEmoji || '✨',
        isOnline,
        lastSeenAt: cm.user.lastSeenAt,
      };
    });

    const others = participants.filter((p) => p.id !== userId);
    const displayName =
      m.conversation.name ||
      others.map((o) => o.displayName).join(', ') ||
      'Personal Space';

    return {
      id: m.conversation.id,
      type: m.conversation.type,
      name: displayName,
      description: m.conversation.description,
      universeTheme: m.conversation.universeTheme,
      isPrivate: m.conversation.isPrivate,
      inviteCode: m.role === 'OWNER' || m.role === 'ADMIN' ? m.conversation.inviteCode : null,
      myRole: m.role,
      unreadCount: m.unreadCount,
      isPinned: m.isPinned,
      isMuted: m.isMuted,
      isArchived: m.isArchived,
      lastMessageAt: m.conversation.lastMessageAt,
      lastMessage: m.conversation.messages[0] || null,
      participants,
    };
  });
}

export async function listDiscoverableRooms(userId: string) {
  const rooms = await prisma.conversation.findMany({
    where: {
      type: 'ROOM',
      isPrivate: false,
      members: { none: { userId } },
    },
    include: {
      _count: { select: { members: true } },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 20,
  });

  return rooms.map((r) => ({
    id: r.id,
    name: r.name || 'Unnamed Room',
    description: r.description,
    universeTheme: r.universeTheme,
    memberCount: r._count.members,
    lastMessageAt: r.lastMessageAt,
  }));
}

export async function getOrCreateDirectConversation(userId: string, targetUserId: string) {
  if (userId === targetUserId) {
    throw new BadRequestError('Cannot start a direct conversation with yourself');
  }

  const [targetUser, blockExists] = await Promise.all([
    prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true },
    }),
    prisma.blockedUser.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: targetUserId },
          { blockerId: targetUserId, blockedId: userId },
        ],
      },
    }),
  ]);

  if (!targetUser || targetUser.status !== 'ACTIVE') {
    throw new NotFoundError('User not found');
  }
  if (blockExists) {
    throw new ForbiddenError('Cannot message a blocked user');
  }

  const existing = await prisma.conversation.findFirst({
    where: {
      type: 'DIRECT',
      AND: [
        { members: { some: { userId } } },
        { members: { some: { userId: targetUserId } } },
      ],
    },
    select: { id: true },
  });

  if (existing) {
    // Ensure it is unarchived for the requester
    await prisma.conversationMember.updateMany({
      where: { conversationId: existing.id, userId },
      data: { isArchived: false },
    });
    return existing.id;
  }

  const created = await prisma.conversation.create({
    data: {
      type: 'DIRECT',
      isPrivate: true,
      creatorId: userId,
      lastMessageAt: new Date(),
      members: {
        create: [
          { userId, role: 'MEMBER' },
          { userId: targetUserId, role: 'MEMBER' },
        ],
      },
    },
    select: { id: true },
  });

  return created.id;
}

export async function createRoom(
  userId: string,
  input: {
    name: string;
    description?: string;
    type: 'GROUP' | 'ROOM';
    isPrivate: boolean;
    universeTheme: string;
    memberIds: string[];
  },
) {
  const uniqueInvitees = Array.from(new Set(input.memberIds.filter((id) => id !== userId)));
  const inviteCode = `VYBE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const cleanName = sanitizePlainText(input.name);
  const cleanDesc = input.description ? sanitizePlainText(input.description) : undefined;

  const created = await prisma.$transaction(async (tx) => {
    const room = await tx.conversation.create({
      data: {
        type: input.type,
        name: cleanName,
        description: cleanDesc,
        isPrivate: input.isPrivate,
        universeTheme: input.universeTheme,
        inviteCode,
        creatorId: userId,
        lastMessageAt: new Date(),
        members: {
          create: [
            { userId, role: 'OWNER' },
            ...uniqueInvitees.map((id) => ({ userId: id, role: 'MEMBER' as const })),
          ],
        },
        messages: {
          create: {
            senderId: userId,
            type: 'SYSTEM',
            content: `Created ${cleanName} in the ${input.universeTheme} universe ✨`,
          },
        },
      },
      select: { id: true, name: true, inviteCode: true },
    });

    if (uniqueInvitees.length > 0) {
      await tx.notification.createMany({
        data: uniqueInvitees.map((recipientId) => ({
          recipientId,
          actorId: userId,
          type: 'ROOM_INVITE',
          title: 'Room Invitation',
          body: `You were invited to ${cleanName}`,
          link: `/chat/${room.id}`,
        })),
      });
    }

    return room;
  });

  for (const recipientId of uniqueInvitees) {
    emitNotificationToUser(recipientId, {
      type: 'ROOM_INVITE',
      title: 'Room Invitation',
      body: `You were invited to ${cleanName}`,
      link: `/chat/${created.id}`,
    });
  }

  return created;
}

export async function joinPublicRoom(userId: string, conversationId: string) {
  const room = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, type: true, isPrivate: true, name: true },
  });

  if (!room || room.type === 'DIRECT') {
    throw new NotFoundError('Room not found');
  }
  if (room.isPrivate) {
    throw new ForbiddenError('This room is private; an invite code is required');
  }

  await prisma.conversationMember.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    update: { isArchived: false },
    create: { conversationId, userId, role: 'MEMBER' },
  });

  return room.id;
}

export async function joinRoomByCode(userId: string, inviteCode: string) {
  const room = await prisma.conversation.findUnique({
    where: { inviteCode: inviteCode.trim().toUpperCase() },
    select: { id: true, type: true, name: true },
  });

  if (!room || room.type === 'DIRECT') {
    throw new NotFoundError('No room matches that invite code');
  }

  await prisma.conversationMember.upsert({
    where: { conversationId_userId: { conversationId: room.id, userId } },
    update: { isArchived: false },
    create: { conversationId: room.id, userId, role: 'MEMBER' },
  });

  return room;
}

export async function inviteMembersToRoom(
  requesterId: string,
  conversationId: string,
  userIds: string[],
) {
  const membership = await verifyConversationMember(requesterId, conversationId);
  if (membership.conversation.type === 'DIRECT') {
    throw new BadRequestError('Cannot invite members to a direct chat');
  }
  if (membership.conversation.isPrivate && !['OWNER', 'ADMIN', 'MODERATOR'].includes(membership.role)) {
    throw new ForbiddenError('Only room admins or moderators can invite members to private rooms');
  }

  const targets = Array.from(new Set(userIds.filter((id) => id !== requesterId)));
  if (targets.length === 0) return { added: 0 };

  await prisma.$transaction(async (tx) => {
    for (const targetId of targets) {
      await tx.conversationMember.upsert({
        where: { conversationId_userId: { conversationId, userId: targetId } },
        update: { isArchived: false },
        create: { conversationId, userId: targetId, role: 'MEMBER' },
      });
    }

    await tx.notification.createMany({
      data: targets.map((recipientId) => ({
        recipientId,
        actorId: requesterId,
        type: 'ROOM_INVITE',
        title: 'Room Invitation',
        body: `You were added to ${membership.conversation.name || 'a VYBE room'}`,
        link: `/chat/${conversationId}`,
      })),
    });
  });

  for (const recipientId of targets) {
    emitNotificationToUser(recipientId, {
      type: 'ROOM_INVITE',
      title: 'Room Invitation',
      body: `You were added to ${membership.conversation.name || 'a VYBE room'}`,
      link: `/chat/${conversationId}`,
    });
  }

  return { added: targets.length };
}

export async function leaveConversation(userId: string, conversationId: string) {
  const membership = await verifyConversationMember(userId, conversationId);
  if (membership.conversation.type === 'DIRECT') {
    throw new BadRequestError('You cannot leave a direct conversation; archive it instead');
  }

  await prisma.conversationMember.delete({
    where: { conversationId_userId: { conversationId, userId } },
  });
}

export async function updateConversationPreferences(
  userId: string,
  conversationId: string,
  prefs: {
    isPinned?: boolean;
    isMuted?: boolean;
    isArchived?: boolean;
    universeTheme?: string;
  },
) {
  const membership = await verifyConversationMember(userId, conversationId);

  const memberPatch: Record<string, boolean> = {};
  if (prefs.isPinned !== undefined) memberPatch.isPinned = prefs.isPinned;
  if (prefs.isMuted !== undefined) memberPatch.isMuted = prefs.isMuted;
  if (prefs.isArchived !== undefined) memberPatch.isArchived = prefs.isArchived;

  if (Object.keys(memberPatch).length > 0) {
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: memberPatch,
    });
  }

  if (prefs.universeTheme) {
    const canChangeRoomTheme =
      membership.conversation.type === 'DIRECT' ||
      ['OWNER', 'ADMIN', 'MODERATOR'].includes(membership.role);
    if (!canChangeRoomTheme) {
      throw new ForbiddenError('Only room admins can change the room universe');
    }
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { universeTheme: prefs.universeTheme },
    });
  }
}
