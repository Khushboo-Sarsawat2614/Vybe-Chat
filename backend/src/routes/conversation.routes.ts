import { Router } from 'express';
import * as conversationController from '../controllers/conversation.controller';
import { requireAuth } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  createDirectConversationSchema,
  createRoomSchema,
  editMessageSchema,
  inviteToRoomSchema,
  joinRoomByCodeSchema,
  sendMessageSchema,
  toggleReactionSchema,
  updateConversationPrefsSchema,
} from '../validators/chat.validator';

const router = Router();

router.use(requireAuth, apiRateLimiter);

router.get('/', conversationController.listConversations);
router.get('/discover', conversationController.discoverRooms);
router.post(
  '/direct',
  validateBody(createDirectConversationSchema),
  conversationController.startDirectConversation,
);
router.post('/rooms', validateBody(createRoomSchema), conversationController.createRoom);
router.post(
  '/rooms/join-code',
  validateBody(joinRoomByCodeSchema),
  conversationController.joinByInviteCode,
);
router.post('/:id/join', conversationController.joinPublicRoom);
router.post('/:id/invite', validateBody(inviteToRoomSchema), conversationController.inviteMembers);
router.post('/:id/leave', conversationController.leaveRoom);
router.patch(
  '/:id/preferences',
  validateBody(updateConversationPrefsSchema),
  conversationController.updatePreferences,
);

router.get('/:id/messages', conversationController.getMessages);
router.post('/:id/messages', validateBody(sendMessageSchema), conversationController.sendMessage);
router.post('/:id/read', conversationController.markRead);

router.patch(
  '/messages/:messageId',
  validateBody(editMessageSchema),
  conversationController.editMessage,
);
router.delete('/messages/:messageId', conversationController.deleteMessage);
router.post('/messages/:messageId/pin', conversationController.togglePinMessage);
router.post(
  '/messages/:messageId/reactions',
  validateBody(toggleReactionSchema),
  conversationController.toggleReaction,
);

export default router;
