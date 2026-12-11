import { Router } from 'express';
import adminRoutes from './admin.routes';
import aiRoutes from './ai.routes';
import authRoutes from './auth.routes';
import conversationRoutes from './conversation.routes';
import dashboardRoutes from './dashboard.routes';
import featuresRoutes from './features.routes';
import healthRoutes from './health.routes';
import socialRoutes from './social.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/social', socialRoutes);
router.use('/conversations', conversationRoutes);
router.use('/ai', aiRoutes);
router.use('/features', featuresRoutes);
router.use('/admin', adminRoutes);

export default router;
