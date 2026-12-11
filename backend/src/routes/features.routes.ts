import { Router } from 'express';
import * as featuresController from '../controllers/features.controller';
import { requireAuth } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  createPollSchema,
  createStorySchema,
  votePollSchema,
} from '../validators/features.validator';

const router = Router();

router.use(requireAuth, apiRateLimiter);

// Stories
router.get('/stories', featuresController.listStories);
router.post('/stories', validateBody(createStorySchema), featuresController.createStory);
router.delete('/stories/:storyId', featuresController.deleteStory);

// Polls
router.get('/conversations/:id/polls', featuresController.listPolls);
router.post(
  '/conversations/:id/polls',
  validateBody(createPollSchema),
  featuresController.createPoll,
);
router.post('/polls/:pollId/vote', validateBody(votePollSchema), featuresController.votePoll);

// Gamification
router.get('/gamification', featuresController.getGamification);
router.post('/gamification/daily-claim', featuresController.claimDaily);

export default router;
