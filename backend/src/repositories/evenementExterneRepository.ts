import { query, queryOne, tx } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  EvenementExterne,
  UpsertEvenementExterneInput,
} from '../domain/evenementExterne';

const COLS = `
  id_evenement_externe, id_account, external_id, summary, description, location,
  start_time, end_time, all_day, html_link, hangout_link, organizer,
  attendees, status, date_sync
`;

/**
 * Persistance du cache Google Calendar. Toutes les méthodes sont scopées à
 * un compte (FK id_account) — pas de fuite cross-user grâce à la jointure
 * email_accounts au moment des lectures.
 */
export const evenementExterneRepository = {
  /**
   * Liste les événements en cache dans une fenêtre [timeMin, timeMax], pour
   * un ou plusieurs comptes (typiquement tous les comptes Gmail du user).
   */
  async listRange(
    accountIds: number[],
    timeMin: string,
    timeMax: string,
  ): Promise<EvenementExterne[]> {
    if (accountIds.length === 0) return [];
    return query<EvenementExterne>(
      `SELECT ${COLS}
         FROM evenements_externes
        WHERE id_account = ANY($1::bigint[])
          AND (
            -- L'event chevauche la fenêtre
            (start_time IS NULL AND end_time IS NULL) -- garde-fou
            OR (start_time < $3::timestamptz AND COALESCE(end_time, start_time) > $2::timestamptz)
          )
        ORDER BY start_time ASC NULLS LAST`,
      [accountIds, timeMin, timeMax],
    );
  },

  /**
   * Liste les N prochains événements futurs pour un ou plusieurs comptes
   * (depuis maintenant). Utilisé par le widget dashboard.
   */
  async listUpcoming(accountIds: number[], limit: number): Promise<EvenementExterne[]> {
    if (accountIds.length === 0) return [];
    return query<EvenementExterne>(
      `SELECT ${COLS}
         FROM evenements_externes
        WHERE id_account = ANY($1::bigint[])
          AND COALESCE(end_time, start_time) >= now()
        ORDER BY start_time ASC NULLS LAST
        LIMIT $2`,
      [accountIds, limit],
    );
  },

  /**
   * Upsert atomique d'une page d'événements pour un compte. Les events
   * existants dans la même fenêtre [windowStart, windowEnd] qui ne sont
   * **pas** présents dans le payload sont supprimés — c'est ce qui propage
   * les annulations/suppressions côté Google.
   *
   * Transactionnel pour éviter qu'un visiteur lise un état intermédiaire
   * (cache vide pendant le DELETE puis re-rempli par les INSERT).
   */
  async replaceWindow(
    idAccount: number,
    windowStart: Date,
    windowEnd: Date,
    events: UpsertEvenementExterneInput[],
  ): Promise<{ upserted: number; deleted: number }> {
    return tx(async (client) => {
      try {
        // Supprime les events de la fenêtre qui ne sont plus dans la nouvelle
        // liste (annulés côté Google).
        const keepIds = events.map((e) => e.externalId);
        const del = await client.query(
          `DELETE FROM evenements_externes
            WHERE id_account = $1
              AND start_time >= $2::timestamptz
              AND start_time <  $3::timestamptz
              AND external_id <> ALL($4::text[])`,
          [idAccount, windowStart.toISOString(), windowEnd.toISOString(), keepIds],
        );

        let upserted = 0;
        for (const e of events) {
          await client.query(
            `INSERT INTO evenements_externes
               (id_account, external_id, summary, description, location,
                start_time, end_time, all_day, html_link, hangout_link,
                organizer, attendees, status, date_sync)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, now())
             ON CONFLICT (id_account, external_id) DO UPDATE SET
               summary      = EXCLUDED.summary,
               description  = EXCLUDED.description,
               location     = EXCLUDED.location,
               start_time   = EXCLUDED.start_time,
               end_time     = EXCLUDED.end_time,
               all_day      = EXCLUDED.all_day,
               html_link    = EXCLUDED.html_link,
               hangout_link = EXCLUDED.hangout_link,
               organizer    = EXCLUDED.organizer,
               attendees    = EXCLUDED.attendees,
               status       = EXCLUDED.status,
               date_sync    = now()`,
            [
              e.idAccount,
              e.externalId,
              e.summary,
              e.description,
              e.location,
              e.startTime,
              e.endTime,
              e.allDay,
              e.htmlLink,
              e.hangoutLink,
              e.organizer,
              JSON.stringify(e.attendees),
              e.status,
            ],
          );
          upserted += 1;
        }
        return { upserted, deleted: del.rowCount ?? 0 };
      } catch (err) {
        throw mapPgError(err);
      }
    });
  },

  /** Timestamp de la dernière sync réussie (pour debug / banner UI). */
  async lastSyncAt(idAccount: number): Promise<Date | null> {
    const row = await queryOne<{ lastSync: Date | null }>(
      `SELECT max(date_sync) AS last_sync FROM evenements_externes WHERE id_account = $1`,
      [idAccount],
    );
    return row?.lastSync ?? null;
  },

  /** Compte d'événements en cache pour un compte (pour l'UI cold-cache). */
  async countByAccount(idAccount: number): Promise<number> {
    const row = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM evenements_externes WHERE id_account = $1`,
      [idAccount],
    );
    return row ? Number(row.count) : 0;
  },
};
