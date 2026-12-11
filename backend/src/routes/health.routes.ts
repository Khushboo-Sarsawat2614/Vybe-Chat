import { Router } from 'express';
import { checkDatabaseHealth } from '../config/database';
import { isRedisConnected } from '../config/redis';

const router = Router();

router.get('/', async (_req, res) => {
  const dbHealthy = await checkDatabaseHealth();
  const redisHealthy = isRedisConnected();

  res.status(dbHealthy ? 200 : 503).json({
    success: dbHealthy,
    service: 'vybe-api',
    timestamp: new Date().toISOString(),
    dependencies: {
      postgres: dbHealthy ? 'up' : 'down',
      redis: redisHealthy ? 'up' : 'degraded',
    },
  });
});

export default router;
