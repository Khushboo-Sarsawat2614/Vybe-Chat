import { MessageType } from '@prisma/client';
import { prisma } from '../config/database';
import { sanitizePlainText } from '../utils/crypto';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import { verifyConversationMember } from './conversation.service';

const MESSAGE_INCLUDE = {
  sender: {
    select: {
      id: true,
      username: true,
      profile: {
        select: {
          displayName: true,
          avatarUrl: true,
          primaryColor: true,
        },
      },
      mood: {
        select: {
          currentMood: true,
          customEmoji: true,
        },
      },
    },
  },
  replyTo: {
    select: {
      id: true,
      content: true,
      deletedAt: true,
      sender: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  },
  reactions: {
    select: {
      id: true,
      emoji: true,
      userId: true,
    },
  },
  readReceipts: {
    select: {
      userId: true,
      readAt: true,
    },
  },
} as const;

export async function getConversationMessages(
  userId: string,
  conversationId: string,
  options: { cursor?: string; limit?: number; search?: string } = {},
) {
  await verifyConversationMember(userId, conversationId);

  const take = Math.min(Math.max(options.limit ?? 35, 1), 100);
  const searchTerm = options.search ? sanitizePlainText(options.search) : '';

  const rows = await prisma.message.findMany({
    where: {
      conversationId,
      ...(searchTerm
        ? {
            deletedAt: null,
            content: { contains: searchTerm, mode: 'insensitive' },
          }
        : {}),
    },
    include: MESSAGE_INCLUDE,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...(options.cursor
      ? {
          cursor: { id: options.cursor },
          skip: 1,
        }
      : {}),
  });

  const hasMore = rows.length > take;
  const pageSlice = hasMore ? rows.slice(0, take) : rows;
  const nextCursor = hasMore ? pageSlice[pageSlice.length - 1]?.id ?? null : null;

  // Return chronological ascending order for chat rendering
  const messages = [...pageSlice].reverse();

  return {
    messages,
    nextCursor,
    hasMore,
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  input: {
    content: string;
    type?: MessageType;
    clientNonce?: string;
    replyToId?: string;
    forwardedFromId?: string;
    effectTag?: string;
  },
) {
  const membership = await verifyConversationMember(userId, conversationId);

  // For DIRECT conversations, ensure neither participant has blocked the other
  if (membership.conversation.type === 'DIRECT') {
    const members = await prisma.conversationMember.findMany({
      where: { conversationId },
      select: { userId: true },
    });
    const peerIds = members.map((m) => m.userId).filter((id) => id !== userId);
    if (peerIds.length > 0) {
      const blocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: { in: peerIds } },
            { blockerId: { in: peerIds }, blockedId: userId },
          ],
        },
      });
      if (blocked) {
        throw new ForbiddenError('Messaging is disabled because one of the users is blocked');
      }
    }
  }

  // Idempotency check using clientNonce
  if (input.clientNonce) {
    const existing = await prisma.message.findUnique({
      where: {
        senderId_clientNonce: {
          senderId: userId,
          clientNonce: input.clientNonce,
        },
      },
      include: MESSAGE_INCLUDE,
    });
    if (existing) {
      return { message: existing, deduplicated: true };
    }
  }

  if (input.replyToId) {
    const replyTarget = await prisma.message.findFirst({
      where: { id: input.replyToId, conversationId },
      select: { id: true },
    });
    if (!replyTarget) {
      throw new BadRequestError('Reply target message does not exist in this conversation');
    }
  }

  const cleanContent = sanitizePlainText(input.content);
  if (!cleanContent) {
    throw new BadRequestError('Message cannot be empty');
  }

  const savedMessage = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: input.type ?? 'TEXT',
        content: cleanContent,
        clientNonce: input.clientNonce || null,
        replyToId: input.replyToId || null,
        forwardedFromId: input.forwardedFromId || null,
        effectTag: input.effectTag || null,
      },
      include: MESSAGE_INCLUDE,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: msg.createdAt },
    });

    await tx.conversationMember.updateMany({
      where: { conversationId, userId: { not: userId } },
      data: { unreadCount: { increment: 1 }, isArchived: false },
    });

    await tx.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: {
        unreadCount: 0,
        lastReadMessageId: msg.id,
        lastReadAt: new Date(),
      },
    });

    return msg;
  });

  return { message: savedMessage, deduplicated: false };
}

export async function editMessage(userId: string, messageId: string, newContent: string) {
  const existing = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!existing || existing.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  await verifyConversationMember(userId, existing.conversationId);

  if (existing.senderId !== userId) {
    throw new ForbiddenError('You can only edit your own messages');
  }

  const cleanContent = sanitizePlainText(newContent);
  if (!cleanContent) {
    throw new BadRequestError('Message cannot be empty');
  }

  return prisma.message.update({
    where: { id: messageId },
    data: {
      content: cleanContent,
      isEdited: true,
      editedAt: new Date(),
    },
    include: MESSAGE_INCLUDE,
  });
}

export async function deleteMessage(userId: string, messageId: string) {
  const existing = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!existing || existing.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  const membership = await verifyConversationMember(userId, existing.conversationId);
  const canModerate = ['OWNER', 'ADMIN', 'MODERATOR'].includes(membership.role);

  if (existing.senderId !== userId && !canModerate) {
    throw new ForbiddenError('You do not have permission to delete this message');
  }

  return prisma.message.update({
    where: { id: messageId },
    data: {
      deletedAt: new Date(),
      content: null,
      isPinned: false,
    },
    include: MESSAGE_INCLUDE,
  });
}

export async function togglePinMessage(userId: string, messageId: string) {
  const existing = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!existing || existing.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  const membership = await verifyConversationMember(userId, existing.conversationId);
  if (
    membership.conversation.type !== 'DIRECT' &&
    !['OWNER', 'ADMIN', 'MODERATOR'].includes(membership.role)
  ) {
    throw new ForbiddenError('Only room moderators can pin messages');
  }

  return prisma.message.update({
    where: { id: messageId },
    data: { isPinned: !existing.isPinned },
    include: MESSAGE_INCLUDE,
  });
}

export async function markConversationRead(userId: string, conversationId: string) {
  await verifyConversationMember(userId, conversationId);

  const latest = await prisma.message.findFirst({
    where: { conversationId, deletedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: {
      unreadCount: 0,
      lastReadAt: new Date(),
      ...(latest ? { lastReadMessageId: latest.id } : {}),
    },
  });

  if (latest) {
    await prisma.readReceipt.upsert({
      where: {
        messageId_userId: {
          messageId: latest.id,
          userId,
        },
      },
      update: { readAt: new Date() },
      create: {
        messageId: latest.id,
        userId,
      },
    });
  }

  return { conversationId, lastReadMessageId: latest?.id ?? null };
}

export async function toggleReaction(userId: string, messageId: string, rawEmoji: string) {
  const emoji = rawEmoji.trim();
  if (!emoji) {
    throw new BadRequestError('Emoji is required');
  }

  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { id: true, conversationId: true, senderId: true, deletedAt: true },
  });

  if (!message || message.deletedAt) {
    throw new NotFoundError('Message not found');
  }

  await verifyConversationMember(userId, message.conversationId);

  const existing = await prisma.messageReaction.findUnique({
    where: {
      messageId_userId_emoji: {
        messageId,
        userId,
        emoji,
      },
    },
  });

  let action: 'added' | 'removed';
  if (existing) {
    await prisma.messageReaction.delete({ where: { id: existing.id } });
    action = 'removed';
  } else {
    await prisma.messageReaction.create({
      data: {
        messageId,
        userId,
        emoji,
      },
    });
    action = 'added';

    if (message.senderId !== userId) {
      await prisma.notification.create({
        data: {
          recipientId: message.senderId,
          actorId: userId,
          type: 'REACTION',
          title: `Reacted ${emoji}`,
          body: `Someone reacted ${emoji} to your message`,
          link: `/chat/${message.conversationId}`,
        },
      });
    }
  }

  const reactions = await prisma.messageReaction.findMany({
    where: { messageId },
    select: { id: true, emoji: true, userId: true },
    orderBy: { createdAt: 'asc' },
  });

  return {
    messageId,
    conversationId: message.conversationId,
    senderId: message.senderId,
    emoji,
    action,
    reactions,
  };
}
