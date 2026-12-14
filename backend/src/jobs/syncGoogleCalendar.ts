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
 * Syncs every active Google account into `evenements_externes`. The calendar
 * (and the dashboard widget) only read from that cache: without this job,
 * no Google event ever shows up.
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
      // Expired token, revoked scope, Google quota: log and move on
      // (one account must not block the others).
      logger.warn(
        { err, idAccount: acc.idAccount, email: acc.email },
        'Google Calendar sync failed for this account',
      );
      result.failed += 1;
    }
  }

  if (result.comptes > 0) {
    logger.info({ ...result }, 'syncGoogleCalendar job finished');
  }
  return result;
}
