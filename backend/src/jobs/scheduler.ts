import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { genererTachesDepuisInteractions } from './genererTachesDepuisInteractions';
import { alerteTachesRetard } from './alerteTachesRetard';
import { backupDb } from './backupDb';
import { syncInboxes } from './syncInboxes';
import { syncNotion } from './syncNotion';
import { syncWhatsapp } from './syncWhatsapp';
import { syncGoogleCalendar } from './syncGoogleCalendar';
import { digestQuotidien } from './digestQuotidien';
import { runWithAudit } from './runWithAudit';

export const SCHEDULE = {
  // Every 5 minutes: safety net for the synchronous creation done by
  // interactionService.create/update. The former 1-minute cadence was oversized
  // once the applyInteractionAutoEffects helper was extracted.
  genererTaches: '*/5 * * * *',
  // Every 2 minutes: synchronise the mailboxes (Gmail + IMAP).
  syncInboxes: '*/2 * * * *',
  // Every 15 minutes: fetch the modified Notion pages (read-only).
  syncNotion: '*/15 * * * *',
  // Every 10 minutes: fetch the latest WhatsApp messages of the followed chats.
  syncWhatsapp: '*/10 * * * *',
  // Every 5 minutes: refresh the local cache of Google Calendar events.
  syncGoogleCalendar: '*/5 * * * *',
  // Every day at 7 a.m.: create the daily digest (in-app notification).
  digestQuotidien: '0 7 * * *',
  // Every Monday at 8 a.m.: e-mail alert about overdue tasks.
  alerteRetard: '0 8 * * 1',
  // Every day at 3 a.m.: pg_dump to BACKUP_DIR (no-op if not configured).
  backupDb: '0 3 * * *',
};

export const JOB_DESCRIPTIONS: Record<keyof typeof SCHEDULE, string> = {
  genererTaches:
    "Transforme les interactions avec 'suite à donner' en tâches à faire.",
  syncInboxes: 'Synchronise en fond toutes les boîtes mail connectées (Gmail + IMAP).',
  syncNotion: 'Récupère les pages modifiées de la DB Notion configurée (read-only).',
  syncWhatsapp:
    'Sync les derniers messages WhatsApp des chats suivis (500 init, 50 incrémental).',
  syncGoogleCalendar:
    'Sync les événements Google Calendar (-1 mois → +6 mois) vers le cache local evenements_externes.',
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
    logger.info('ENABLE_JOBS=false: scheduler disabled');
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
    cron.schedule(SCHEDULE.syncWhatsapp, cronWrap('syncWhatsapp', syncWhatsapp), opts),
  );
  tasks.push(
    cron.schedule(
      SCHEDULE.syncGoogleCalendar,
      cronWrap('syncGoogleCalendar', syncGoogleCalendar),
      opts,
    ),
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
    'Scheduler started',
  );
}

export function stopScheduler(): void {
  for (const t of tasks) {
    t.stop();
  }
  tasks.length = 0;
}
