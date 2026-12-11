import { createAdapter } from '@socket.io/redis-adapter';
import { Server as HttpServer } from 'http';
import Redis from 'ioredis';
import { Server, Socket } from 'socket.io';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { markSocketOffline, markSocketOnline } from '../config/redis';
import { verifyConversationMember } from '../services/conversation.service';
import * as messageService from '../services/message.service';
import { verifyAccessToken } from '../utils/crypto';
import { logger } from '../utils/logger';
import { sendMessageSchema, toggleReactionSchema } from '../validators/chat.validator';
import { emitNotificationToUser, setSocketServer } from './emitter';

interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    username: string;
    displayName: string;
    presenceStatus: string;
    sessionId: string;
  };
}

type SocketAck<T = unknown> = (response: { ok: boolean; data?: T; error?: string }) => void;

export function createSocketServer(
  httpServer: HttpServer,
  redisClients?: { pub: Redis | null; sub: Redis | null },
): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  setSocketServer(io);

  if (redisClients?.pub && redisClients?.sub) {
    io.adapter(createAdapter(redisClients.pub, redisClients.sub));
    logger.info({ component: 'socket' }, 'Socket.io Redis adapter attached');
  }

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

      if (!token) {
        next(new Error('Unauthorized'));
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          username: true,
          status: true,
          tokenVersion: true,
          profile: { select: { displayName: true, presenceStatus: true } },
        },
      });

      if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== payload.tokenVersion) {
        next(new Error('Unauthorized'));
        return;
      }

      const session = await prisma.session.findFirst({
        where: {
          id: payload.sessionId,
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });

      if (!session) {
        next(new Error('Session revoked'));
        return;
      }

      socket.data.userId = user.id;
      socket.data.username = user.username;
      socket.data.displayName = user.profile?.displayName || user.username;
      socket.data.presenceStatus = user.profile?.presenceStatus || 'ONLINE';
      socket.data.sessionId = session.id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const { userId, username, displayName, presenceStatus } = socket.data;

    if (presenceStatus !== 'INVISIBLE') {
      await markSocketOnline(userId, socket.id);
    }
    socket.join(`user:${userId}`);

    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    });

    for (const member of memberships) {
      socket.join(`conversation:${member.conversationId}`);
    }

    if (presenceStatus !== 'INVISIBLE') {
      io.emit('presence:update', {
        userId,
        status: presenceStatus === 'OFFLINE' ? 'ONLINE' : presenceStatus,
      });
    }

    // Typing indicators (verified per room, ephemeral, never persisted to DB)
    socket.on(
      'typing:start',
      async (payload: { conversationId?: string }) => {
        if (!payload?.conversationId) return;
        try {
          await verifyConversationMember(userId, payload.conversationId);
          socket.to(`conversation:${payload.conversationId}`).emit('typing:update', {
            conversationId: payload.conversationId,
            userId,
            username,
            displayName,
            isTyping: true,
          });
        } catch {
          // Silently ignore unauthorized typing pings
        }
      },
    );

    socket.on(
      'typing:stop',
      async (payload: { conversationId?: string }) => {
        if (!payload?.conversationId) return;
        try {
          await verifyConversationMember(userId, payload.conversationId);
          socket.to(`conversation:${payload.conversationId}`).emit('typing:update', {
            conversationId: payload.conversationId,
            userId,
            username,
            displayName,
            isTyping: false,
          });
        } catch {
          // Silently ignore unauthorized typing pings
        }
      },
    );

    // Toggle emoji reaction in real time
    socket.on(
      'reaction:toggle',
      async (payload: { messageId?: string; emoji?: string }, ack?: SocketAck) => {
        try {
          if (!payload?.messageId) {
            ack?.({ ok: false, error: 'messageId is required' });
            return;
          }
          const parsed = toggleReactionSchema.safeParse({ emoji: payload.emoji });
          if (!parsed.success) {
            ack?.({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid emoji' });
            return;
          }

          const result = await messageService.toggleReaction(
            userId,
            payload.messageId,
            parsed.data.emoji,
          );

          io.to(`conversation:${result.conversationId}`).emit('message:reaction', {
            conversationId: result.conversationId,
            messageId: result.messageId,
            reactions: result.reactions,
            actorId: userId,
            emoji: result.emoji,
            action: result.action,
          });

          if (result.action === 'added' && result.senderId !== userId) {
            emitNotificationToUser(result.senderId, {
              type: 'REACTION',
              title: `Reacted ${result.emoji}`,
              body: `@${username} reacted ${result.emoji} to your message`,
              link: `/chat/${result.conversationId}`,
            });
          }

          ack?.({ ok: true, data: result });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      },
    );

    // Join a specific conversation room after verifying membership in DB
    socket.on(
      'conversation:join',
      async (payload: { conversationId?: string }, ack?: SocketAck) => {
        try {
          if (!payload?.conversationId) {
            ack?.({ ok: false, error: 'Missing conversationId' });
            return;
          }
          await verifyConversationMember(userId, payload.conversationId);
          socket.join(`conversation:${payload.conversationId}`);
          ack?.({ ok: true });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      },
    );

    // Send a real-time message: validate -> persist to PostgreSQL -> ack & broadcast
    socket.on(
      'message:send',
      async (
        payload: {
          conversationId?: string;
          content?: string;
          type?: 'TEXT' | 'SYSTEM' | 'STICKER' | 'GIF';
          clientNonce?: string;
          replyToId?: string;
          effectTag?: 'hearts' | 'confetti' | 'sparkle';
        },
        ack?: SocketAck,
      ) => {
        try {
          if (!payload?.conversationId) {
            ack?.({ ok: false, error: 'conversationId is required' });
            return;
          }

          const parsed = sendMessageSchema.safeParse({
            content: payload.content,
            type: payload.type ?? 'TEXT',
            clientNonce: payload.clientNonce,
            replyToId: payload.replyToId,
            effectTag: payload.effectTag,
          });

          if (!parsed.success) {
            ack?.({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid message' });
            return;
          }

          const result = await messageService.sendMessage(
            userId,
            payload.conversationId,
            parsed.data,
          );

          socket.join(`conversation:${payload.conversationId}`);

          if (!result.deduplicated) {
            io.to(`conversation:${payload.conversationId}`).emit('message:new', result.message);
          }

          ack?.({ ok: true, data: result });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      },
    );

    socket.on(
      'message:read',
      async (payload: { conversationId?: string }, ack?: SocketAck) => {
        try {
          if (!payload?.conversationId) {
            ack?.({ ok: false, error: 'conversationId is required' });
            return;
          }
          const receipt = await messageService.markConversationRead(userId, payload.conversationId);
          io.to(`conversation:${payload.conversationId}`).emit('conversation:read', {
            conversationId: payload.conversationId,
            userId,
            lastReadMessageId: receipt.lastReadMessageId,
          });
          ack?.({ ok: true, data: receipt });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      },
    );

    socket.on('disconnect', async () => {
      const wentOffline = await markSocketOffline(userId, socket.id);
      if (wentOffline) {
        await prisma.user
          .update({ where: { id: userId }, data: { lastSeenAt: new Date() } })
          .catch(() => undefined);
        io.emit('presence:update', {
          userId,
          status: 'OFFLINE',
          lastSeenAt: new Date().toISOString(),
        });
      }
    });
  });

  return io;
}
