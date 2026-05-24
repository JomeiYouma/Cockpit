import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { genererTachesDepuisInteractions } from './genererTachesDepuisInteractions';
import { alerteTachesRetard } from './alerteTachesRetard';
import { backupDb } from './backupDb';
import { syncInboxes } from './syncInboxes';
import { syncNotion } from './syncNotion';
import { digestQuotidien } from './digestQuotidien';
import { runWithAudit } from './runWithAudit';

export const SCHEDULE = {
  // Toutes les minutes : transforme les interactions à suite_a_donner en tâches.
  genererTaches: '* * * * *',
  // Toutes les 2 minutes : synchronise les boîtes mail (Gmail + IMAP).
  syncInboxes: '*/2 * * * *',
  // Toutes les 15 minutes : récupère les pages Notion modifiées (read-only).
  syncNotion: '*/15 * * * *',
  // Tous les jours à 7h : crée le digest quotidien (notification in-app).
  digestQuotidien: '0 7 * * *',
  // Tous les lundis à 8h : alerte par mail des tâches en retard.
  alerteRetard: '0 8 * * 1',
  // Tous les jours à 3h : dump pg_dump vers BACKUP_DIR (no-op si non configuré).
  backupDb: '0 3 * * *',
};

export const JOB_DESCRIPTIONS: Record<keyof typeof SCHEDULE, string> = {
  genererTaches:
    "Transforme les interactions avec 'suite à donner' en tâches à faire.",
  syncInboxes: 'Synchronise en fond toutes les boîtes mail connectées (Gmail + IMAP).',
  syncNotion: 'Récupère les pages modifiées de la DB Notion configurée (read-only).',
  digestQuotidien: 'Crée chaque matin une notification récap (tâches, événements, mails).',
  alerteRetard: 'Envoie un mail récapitulatif aux utilisateurs ayant des tâches en retard.',
  backupDb: 'Backup quotidien pg_dump vers BACKUP_DIR (avec rétention).',
};

const tasks: ScheduledTask[] = [];

function cronWrap(name: string, fn: () => Promise<unknown>): () => Promise<void> {
  return async () => {
    await runWithAudit(name, fn, { trigger: 'cron' });
  };
}

export function startScheduler(): void {
  if (!env.ENABLE_JOBS) {
    logger.info('ENABLE_JOBS=false — scheduler désactivé');
    return;
  }

  const opts = { timezone: env.CRON_TZ };

  tasks.push(
    cron.schedule(SCHEDULE.genererTaches, cronWrap('genererTaches', genererTachesDepuisInteractions), opts),
  );
  tasks.push(
    cron.schedule(SCHEDULE.syncInboxes, cronWrap('syncInboxes', syncInboxes), opts),
  );
  tasks.push(
    cron.schedule(SCHEDULE.syncNotion, cronWrap('syncNotion', syncNotion), opts),
  );
  tasks.push(
    cron.schedule(SCHEDULE.digestQuotidien, cronWrap('digestQuotidien', digestQuotidien), opts),
  );
  tasks.push(
    cron.schedule(SCHEDULE.alerteRetard, cronWrap('alerteRetard', alerteTachesRetard), opts),
  );
  tasks.push(cron.schedule(SCHEDULE.backupDb, cronWrap('backupDb', backupDb), opts));

  logger.info(
    {
      enabled: true,
      tz: env.CRON_TZ,
      schedules: SCHEDULE,
    },
    'Scheduler démarré',
  );
}

export function stopScheduler(): void {
  for (const t of tasks) {
    t.stop();
  }
  tasks.length = 0;
}
