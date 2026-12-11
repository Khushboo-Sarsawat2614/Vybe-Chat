import http from 'http';
import { createApp } from './app';
import { prisma } from './config/database';
import { env } from './config/env';
import { closeRedis, initRedis } from './config/redis';
import { createSocketServer } from './socket';
import { logger } from './utils/logger';

async function bootstrap() {
  const redis = await initRedis();
  const app = createApp();
  const httpServer = http.createServer(app);

  createSocketServer(httpServer, { pub: redis.pub, sub: redis.sub });

  httpServer.listen(env.PORT, () => {
    logger.info(
      {
        component: 'server',
        port: env.PORT,
        env: env.NODE_ENV,
        redisConnected: redis.connected,
      },
      `VYBE backend listening on http://localhost:${env.PORT}`,
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ component: 'server', signal }, 'Shutting down gracefully...');
    httpServer.close(async () => {
      await Promise.allSettled([prisma.$disconnect(), closeRedis()]);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ component: 'bootstrap', error: (err as Error).message }, 'Failed to start server');
  process.exit(1);
});
