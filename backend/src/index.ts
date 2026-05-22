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
  logger.info(`API démarrée sur http://localhost:${env.PORT} (${env.NODE_ENV})`);
  try {
    await bootstrapFirstAdmin();
  } catch (err) {
    logger.error({ err }, 'Échec bootstrap premier admin (l\'app continue de tourner).');
  }
  startScheduler();
  startDiscordBot();
  startWhatsapp();
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`Signal ${signal} reçu, arrêt en cours…`);
  stopScheduler();
  stopDiscordBot();
  stopWhatsapp();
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
