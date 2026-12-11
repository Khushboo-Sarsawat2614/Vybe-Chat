import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from '../validators/auth.validator';
import { registerDeviceKeySchema } from '../validators/admin.validator';

const router = Router();

router.get('/providers', authController.getProviders);
router.post('/signup', authRateLimiter, validateBody(signupSchema), authController.signup);
router.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
router.post('/refresh', authRateLimiter, authController.refresh);
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.me);

router.post(
  '/verify-email',
  authRateLimiter,
  validateBody(verifyEmailSchema),
  authController.verifyEmail,
);
router.post('/resend-verification', requireAuth, authRateLimiter, authController.resendVerification);
router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  authController.resetPassword,
);

router.get('/sessions', requireAuth, authController.listSessions);
router.delete('/sessions/:sessionId', requireAuth, authController.revokeSession);
router.patch(
  '/devices/public-key',
  requireAuth,
  validateBody(registerDeviceKeySchema),
  authController.registerDeviceKey,
);

router.get('/google', authController.googleOAuthStart);
router.get('/google/callback', authController.googleOAuthCallback);

export default router;
