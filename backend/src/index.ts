import { buildApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { closePool } from './config/db';
import { startScheduler, stopScheduler } from './jobs/scheduler';

const app = buildApp();

const server = app.listen(env.PORT, () => {
  logger.info(`API démarrée sur http://localhost:${env.PORT} (${env.NODE_ENV})`);
  startScheduler();
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`Signal ${signal} reçu, arrêt en cours…`);
  stopScheduler();
  server.close(async () => {
    await closePool();
    logger.info('Arrêt propre.');
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('Arrêt forcé après 10s.');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
