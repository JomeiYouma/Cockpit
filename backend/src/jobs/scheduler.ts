import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { genererActionsDepuisInteractions } from './genererActionsDepuisInteractions';
import { syncSendy } from './syncSendy';
import { alerteActionsRetard } from './alerteActionsRetard';
import { backupDb } from './backupDb';
import { runWithAudit } from './runWithAudit';

export const SCHEDULE = {
  // Toutes les minutes : transforme les interactions à suite_a_donner en actions.
  genererActions: '* * * * *',
  // Toutes les 15 minutes : pousse les contacts_mailing pending vers Sendy.
  syncSendy: '*/15 * * * *',
  // Tous les lundis à 8h : alerte par mail des actions en retard.
  alerteRetard: '0 8 * * 1',
  // Tous les jours à 3h : dump pg_dump vers BACKUP_DIR (no-op si non configuré).
  backupDb: '0 3 * * *',
};

export const JOB_DESCRIPTIONS: Record<keyof typeof SCHEDULE, string> = {
  genererActions:
    "Transforme les interactions avec 'suite à donner' en actions à faire.",
  syncSendy: 'Pousse les contacts mailing en attente vers Sendy (subscribe/unsubscribe).',
  alerteRetard: 'Envoie un mail récapitulatif aux utilisateurs ayant des actions en retard.',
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
    cron.schedule(SCHEDULE.genererActions, cronWrap('genererActions', genererActionsDepuisInteractions), opts),
  );
  tasks.push(cron.schedule(SCHEDULE.syncSendy, cronWrap('syncSendy', syncSendy), opts));
  tasks.push(
    cron.schedule(SCHEDULE.alerteRetard, cronWrap('alerteRetard', alerteActionsRetard), opts),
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
