import { Router } from 'express';
import * as socialController from '../controllers/social.controller';
import { requireAuth } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  blockUserSchema,
  respondFriendRequestSchema,
  sendFriendRequestSchema,
} from '../validators/chat.validator';
import { createUserReportSchema } from '../validators/admin.validator';

const router = Router();

router.use(requireAuth, apiRateLimiter);

router.get('/friends', socialController.listFriends);
router.get('/search', socialController.searchUsers);
router.post('/friends/request', validateBody(sendFriendRequestSchema), socialController.sendRequest);
router.post(
  '/friends/requests/:requestId/respond',
  validateBody(respondFriendRequestSchema),
  socialController.respondRequest,
);
router.delete('/friends/requests/:requestId', socialController.cancelRequest);
router.delete('/friends/:friendId', socialController.removeFriend);

router.post('/block', validateBody(blockUserSchema), socialController.blockUser);
router.delete('/block/:userId', socialController.unblockUser);
router.post('/reports', validateBody(createUserReportSchema), socialController.reportUser);
router.get('/users/:userId/keys', socialController.getUserPublicKeys);

export default router;
