import { buildApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { closePool } from './config/db';
import { startScheduler, stopScheduler } from './jobs/scheduler';
import { startDiscordBot, stopDiscordBot } from './services/discordService';
import { startWhatsapp, stopWhatsapp } from './services/whatsappService';
import { bootstrapFirstAdmin } from './bootstrap';

const app = buildApp();

const server = app.listen(env.PORT, async () => {
  logger.info(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  try {
    await bootstrapFirstAdmin();
  } catch (err) {
    logger.error({ err }, 'First admin bootstrap failed (the app keeps running).');
  }
  startScheduler();
  startDiscordBot();
  startWhatsapp();
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`Signal ${signal} received, shutting down…`);
  stopScheduler();
  stopDiscordBot();
  stopWhatsapp();
  server.close(async () => {
    await closePool();
    logger.info('Clean shutdown.');
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('Forced shutdown after 10 s.');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
