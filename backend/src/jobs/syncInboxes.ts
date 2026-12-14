import { query } from '../db/client';
import { userRepository } from '../repositories/userRepository';
import { inboxService } from '../services/inboxService';
import { logger } from '../config/logger';

interface Result {
  utilisateurs: number;
  messages_synced: number;
  erreurs: number;
}

/**
 * Background sync of every mailbox (Gmail + IMAP) of every active user,
 * so the inbox stays up to date without clicking "Sync".
 */
export async function syncInboxes(): Promise<Result> {
  const result: Result = { utilisateurs: 0, messages_synced: 0, erreurs: 0 };

  const rows = await query<{ idUser: number }>(
    `SELECT id_user FROM users WHERE actif = TRUE`,
  );

  for (const { idUser } of rows) {
    const user = await userRepository.findById(idUser);
    if (!user) continue;
    result.utilisateurs += 1;
    try {
      const r = await inboxService.syncAll(user, 30);
      result.messages_synced += r.synced;
    } catch (err) {
      logger.warn({ err, idUser }, 'User inbox auto-sync failed');
      result.erreurs += 1;
    }
  }

  logger.info({ ...result }, 'syncInboxes job finished');
  return result;
}
