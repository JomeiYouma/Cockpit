import { query, queryOne } from '../db/client';
import { notificationRepository } from '../repositories/notificationRepository';
import { logger } from '../config/logger';

interface Result {
  utilisateurs: number;
  digests_crees: number;
}

interface UserStats {
  tachesAujourdhui: number;
  tachesRetard: number;
  evenementsAujourdhui: number;
  mailsNonLus: number;
}

async function computeStats(userId: number): Promise<UserStats> {
  const row = await queryOne<UserStats>(
    `SELECT
       (SELECT count(*) FROM taches
         WHERE statut_tache IN ('a_faire','en_cours')
           AND date_echeance = CURRENT_DATE)                          AS "tachesAujourdhui",
       (SELECT count(*) FROM taches
         WHERE statut_tache IN ('a_faire','en_cours')
           AND date_echeance < CURRENT_DATE)                          AS "tachesRetard",
       (SELECT count(*) FROM evenements
         WHERE date_debut = CURRENT_DATE)                             AS "evenementsAujourdhui",
       (SELECT count(*) FROM email_threads t
          JOIN email_accounts a ON a.id_account = t.id_account
         WHERE a.id_user = $1 AND t.lu = FALSE)                       AS "mailsNonLus"`,
    [userId],
  );
  return (
    row ?? {
      tachesAujourdhui: 0,
      tachesRetard: 0,
      evenementsAujourdhui: 0,
      mailsNonLus: 0,
    }
  );
}

function buildCorps(s: UserStats): string {
  const parts: string[] = [];
  if (s.tachesAujourdhui > 0)
    parts.push(`${s.tachesAujourdhui} tâche${s.tachesAujourdhui > 1 ? 's' : ''} à faire aujourd'hui`);
  if (s.tachesRetard > 0)
    parts.push(`${s.tachesRetard} en retard`);
  if (s.evenementsAujourdhui > 0)
    parts.push(`${s.evenementsAujourdhui} événement${s.evenementsAujourdhui > 1 ? 's' : ''}`);
  if (s.mailsNonLus > 0)
    parts.push(`${s.mailsNonLus} mail${s.mailsNonLus > 1 ? 's' : ''} non lu${s.mailsNonLus > 1 ? 's' : ''}`);
  if (parts.length === 0) return 'Rien d\'urgent aujourd\'hui — journée tranquille.';
  return parts.join(' · ');
}

/**
 * Crée chaque matin une notification "digest" par utilisateur actif, résumant
 * tâches du jour, retards, événements et mails non lus. Idempotent : pas de
 * second digest si un a déjà été créé aujourd'hui.
 */
export async function digestQuotidien(): Promise<Result> {
  const result: Result = { utilisateurs: 0, digests_crees: 0 };

  const users = await query<{ idUser: number }>(
    `SELECT id_user FROM users WHERE actif = TRUE`,
  );

  for (const { idUser } of users) {
    result.utilisateurs += 1;
    if (await notificationRepository.existsTodayOfType(idUser, 'digest')) {
      continue;
    }
    const stats = await computeStats(idUser);
    await notificationRepository.insert({
      idUser,
      type: 'digest',
      titre: 'Ton récap du jour',
      corps: buildCorps(stats),
      lien: '/',
    });
    result.digests_crees += 1;
  }

  // Purge les notifications lues de plus de 30 jours.
  await notificationRepository.deleteOldRead(30);

  logger.info({ ...result }, 'Job digestQuotidien terminé');
  return result;
}
