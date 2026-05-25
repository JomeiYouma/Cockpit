import { logger } from '../config/logger';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { googleCalendarService } from '../services/googleCalendarService';

interface Result {
  comptes: number;
  upserted: number;
  deleted: number;
  failed: number;
}

/**
 * Sync tous les comptes Google actifs vers `evenements_externes`. Le calendrier
 * (et le widget dashboard) lisent uniquement du cache — sans ce job, plus
 * jamais d'event Google n'apparaît.
 */
export async function syncGoogleCalendar(): Promise<Result> {
  const result: Result = { comptes: 0, upserted: 0, deleted: 0, failed: 0 };
  const accounts = await emailAccountRepository.listAllGmail();
  result.comptes = accounts.length;

  for (const acc of accounts) {
    try {
      const r = await googleCalendarService.syncAccount(acc.idAccount);
      result.upserted += r.upserted;
      result.deleted += r.deleted;
    } catch (err) {
      // Token expiré, scope retiré, quota Google — on log et on continue
      // (les autres comptes ne doivent pas être bloqués par un seul).
      logger.warn(
        { err, idAccount: acc.idAccount, email: acc.email },
        'Sync Google Calendar échoué pour ce compte',
      );
      result.failed += 1;
    }
  }

  if (result.comptes > 0) {
    logger.info({ ...result }, 'Job syncGoogleCalendar terminé');
  }
  return result;
}
