import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { apiRateLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';
import { resolveReportSchema, updateUserStatusSchema } from '../validators/admin.validator';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'MODERATOR'), apiRateLimiter);

router.get('/overview', adminController.getOverview);
router.get('/users', adminController.listUsers);
router.patch(
  '/users/:userId/status',
  requireRole('ADMIN'),
  validateBody(updateUserStatusSchema),
  adminController.updateUserStatus,
);
router.get('/reports', adminController.listReports);
router.patch(
  '/reports/:reportId',
  validateBody(resolveReportSchema),
  adminController.resolveReport,
);
router.get('/rooms', adminController.listRooms);
router.get('/audit-logs', adminController.listAuditLogs);

export default router;
