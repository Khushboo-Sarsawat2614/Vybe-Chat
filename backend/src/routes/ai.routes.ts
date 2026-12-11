import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';
import { requireAuth } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import { aiAssistSchema, aiConsentSchema } from '../validators/features.validator';

const router = Router();

router.use(requireAuth, apiRateLimiter);

router.get('/consent', aiController.getConsent);
router.post('/consent', validateBody(aiConsentSchema), aiController.setConsent);
router.post('/conversations/:id/missed', aiController.whatDidIMiss);
router.post('/assist', validateBody(aiAssistSchema), aiController.assist);

export default router;
