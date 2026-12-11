import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { requireAuth } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  updateMoodSchema,
  updateProfileSchema,
  updateThemeSchema,
} from '../validators/auth.validator';

const router = Router();

router.use(requireAuth, apiRateLimiter);

router.get('/bootstrap', dashboardController.getBootstrap);
router.patch('/theme', validateBody(updateThemeSchema), dashboardController.updateTheme);
router.patch('/mood', validateBody(updateMoodSchema), dashboardController.updateMood);
router.patch('/profile', validateBody(updateProfileSchema), dashboardController.updateProfile);
router.post('/notifications/read', dashboardController.markNotificationsRead);
router.get('/search', dashboardController.search);

export default router;
