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
  // Toutes les 5 minutes : filet de sécurité pour la création synchrone faite
  // par interactionService.create/update. La cadence d'1 min était sur-dimensionnée
  // depuis l'extraction du helper applyInteractionAutoEffects.
  genererTaches: '*/5 * * * *',
  // Toutes les 2 minutes : synchronise les boîtes mail (Gmail + IMAP).
  syncInboxes: '*/2 * * * *',
  // Toutes les 15 minutes : récupère les pages Notion modifiées (read-only).
  syncNotion: '*/15 * * * *',
  // Toutes les 10 minutes : récupère les derniers messages WhatsApp des chats suivis.
  syncWhatsapp: '*/10 * * * *',
  // Toutes les 5 minutes : met à jour le cache local des événements Google Calendar.
  syncGoogleCalendar: '*/5 * * * *',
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
    'Scheduler démarré',
  );
}

export function stopScheduler(): void {
  for (const t of tasks) {
    t.stop();
  }
  tasks.length = 0;
}
