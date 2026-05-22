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
 * Synchronise en tâche de fond toutes les boîtes mail (Gmail + IMAP) de tous
 * les utilisateurs actifs. Permet d'avoir une inbox à jour sans cliquer "Sync".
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
      logger.warn({ err, idUser }, 'Échec auto-sync inbox utilisateur');
      result.erreurs += 1;
    }
  }

  logger.info({ ...result }, 'Job syncInboxes terminé');
  return result;
}
