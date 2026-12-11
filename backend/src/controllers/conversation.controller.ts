import { NextFunction, Request, Response } from 'express';
import * as conversationService from '../services/conversation.service';
import * as messageService from '../services/message.service';
import { emitNotificationToUser, getSocketServer } from '../socket/emitter';

export async function listConversations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filter =
      req.query.filter === 'pinned' || req.query.filter === 'archived' ? req.query.filter : 'all';
    const conversations = await conversationService.listUserConversations(req.user!.id, filter);
    res.json({ success: true, data: { conversations } });
  } catch (err) {
    next(err);
  }
}

export async function discoverRooms(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rooms = await conversationService.listDiscoverableRooms(req.user!.id);
    res.json({ success: true, data: { rooms } });
  } catch (err) {
    next(err);
  }
}

export async function startDirectConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversationId = await conversationService.getOrCreateDirectConversation(
      req.user!.id,
      req.body.targetUserId,
    );
    res.status(201).json({ success: true, data: { conversationId } });
  } catch (err) {
    next(err);
  }
}

export async function createRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const room = await conversationService.createRoom(req.user!.id, req.body);
    const io = getSocketServer();
    if (io) {
      io.to(`user:${req.user!.id}`).socketsJoin(`conversation:${room.id}`);
    }
    res.status(201).json({ success: true, data: { room } });
  } catch (err) {
    next(err);
  }
}

export async function joinPublicRoom(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = await conversationService.joinPublicRoom(req.user!.id, String(req.params.id));
    getSocketServer()?.to(`user:${req.user!.id}`).socketsJoin(`conversation:${id}`);
    res.json({ success: true, data: { conversationId: id } });
  } catch (err) {
    next(err);
  }
}

export async function joinByInviteCode(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const room = await conversationService.joinRoomByCode(req.user!.id, req.body.inviteCode);
    getSocketServer()?.to(`user:${req.user!.id}`).socketsJoin(`conversation:${room.id}`);
    res.json({ success: true, data: { room } });
  } catch (err) {
    next(err);
  }
}

export async function inviteMembers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await conversationService.inviteMembersToRoom(
      req.user!.id,
      String(req.params.id),
      req.body.userIds,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function leaveRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const conversationId = String(req.params.id);
    await conversationService.leaveConversation(req.user!.id, conversationId);
    getSocketServer()?.to(`user:${req.user!.id}`).socketsLeave(`conversation:${conversationId}`);
    res.json({ success: true, message: 'Left room' });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversationId = String(req.params.id);
    await conversationService.updateConversationPreferences(
      req.user!.id,
      conversationId,
      req.body,
    );
    if (req.body.universeTheme) {
      getSocketServer()?.to(`conversation:${conversationId}`).emit('conversation:universe', {
        conversationId,
        universeTheme: req.body.universeTheme,
      });
    }
    res.json({ success: true, message: 'Conversation preferences updated' });
  } catch (err) {
    next(err);
  }
}

export async function getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;

    const data = await messageService.getConversationMessages(
      req.user!.id,
      String(req.params.id),
      { cursor, search, limit: Number.isFinite(limit) ? limit : undefined },
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const conversationId = String(req.params.id);
    const result = await messageService.sendMessage(req.user!.id, conversationId, req.body);

    if (!result.deduplicated) {
      getSocketServer()?.to(`conversation:${conversationId}`).emit('message:new', result.message);
    }

    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function editMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const updated = await messageService.editMessage(
      req.user!.id,
      String(req.params.messageId),
      req.body.content,
    );
    getSocketServer()
      ?.to(`conversation:${updated.conversationId}`)
      .emit('message:updated', updated);
    res.json({ success: true, data: { message: updated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const deleted = await messageService.deleteMessage(req.user!.id, String(req.params.messageId));
    getSocketServer()
      ?.to(`conversation:${deleted.conversationId}`)
      .emit('message:deleted', deleted);
    res.json({ success: true, data: { message: deleted } });
  } catch (err) {
    next(err);
  }
}

export async function togglePinMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await messageService.togglePinMessage(
      req.user!.id,
      String(req.params.messageId),
    );
    getSocketServer()
      ?.to(`conversation:${updated.conversationId}`)
      .emit('message:updated', updated);
    res.json({ success: true, data: { message: updated } });
  } catch (err) {
    next(err);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const receipt = await messageService.markConversationRead(
      req.user!.id,
      String(req.params.id),
    );
    getSocketServer()
      ?.to(`conversation:${req.params.id}`)
      .emit('conversation:read', {
        conversationId: String(req.params.id),
        userId: req.user!.id,
        lastReadMessageId: receipt.lastReadMessageId,
      });
    res.json({ success: true, data: receipt });
  } catch (err) {
    next(err);
  }
}

export async function toggleReaction(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await messageService.toggleReaction(
      req.user!.id,
      String(req.params.messageId),
      req.body.emoji,
    );

    getSocketServer()
      ?.to(`conversation:${result.conversationId}`)
      .emit('message:reaction', {
        conversationId: result.conversationId,
        messageId: result.messageId,
        reactions: result.reactions,
        actorId: req.user!.id,
        emoji: result.emoji,
        action: result.action,
      });

    if (result.action === 'added' && result.senderId !== req.user!.id) {
      emitNotificationToUser(result.senderId, {
        type: 'REACTION',
        title: `Reacted ${result.emoji}`,
        body: `@${req.user!.username} reacted ${result.emoji} to your message`,
        link: `/chat/${result.conversationId}`,
      });
    }

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
