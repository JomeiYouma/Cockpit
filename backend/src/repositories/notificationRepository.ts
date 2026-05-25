import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
import type { Notification, CreateNotificationInput } from '../domain/notification';

const COLS = `
  id_notification, id_user, type, titre, corps, lien, lu, date_creation
`;

export const notificationRepository = {
  async listByUser(userId: number, limit = 30): Promise<Notification[]> {
    return query<Notification>(
      `SELECT ${COLS} FROM notifications
        WHERE id_user = $1
        ORDER BY date_creation DESC
        LIMIT $2`,
      [userId, limit],
    );
  },

  async countUnread(userId: number): Promise<number> {
    const row = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM notifications
        WHERE id_user = $1 AND lu = FALSE`,
      [userId],
    );
    return row ? Number(row.count) : 0;
  },

  async insert(input: CreateNotificationInput): Promise<Notification> {
    try {
      const row = await queryOne<Notification>(
        `INSERT INTO notifications (id_user, type, titre, corps, lien)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLS}`,
        [
          input.idUser,
          input.type,
          input.titre,
          input.corps ?? null,
          input.lien ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT notification a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async markRead(idNotification: number, userId: number): Promise<void> {
    await queryOne(
      `UPDATE notifications SET lu = TRUE
        WHERE id_notification = $1 AND id_user = $2`,
      [idNotification, userId],
    );
  },

  async markAllRead(userId: number): Promise<void> {
    await queryOne(
      `UPDATE notifications SET lu = TRUE WHERE id_user = $1 AND lu = FALSE`,
      [userId],
    );
  },

  async delete(idNotification: number, userId: number): Promise<boolean> {
    const row = await queryOne<{ id_notification: number }>(
      `DELETE FROM notifications
        WHERE id_notification = $1 AND id_user = $2
        RETURNING id_notification`,
      [idNotification, userId],
    );
    return row !== null;
  },

  /** Vrai si une notification de ce type a déjà été créée aujourd'hui pour le user. */
  async existsTodayOfType(userId: number, type: string): Promise<boolean> {
    const row = await queryOne<{ exists: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM notifications
          WHERE id_user = $1 AND type = $2
            AND date_creation >= date_trunc('day', now())
       ) AS exists`,
      [userId, type],
    );
    return row?.exists ?? false;
  },

  /** Purge les notifications lues plus vieilles que N jours. */
  async deleteOldRead(days: number): Promise<number> {
    const row = await queryOne<{ count: string }>(
      `WITH del AS (
         DELETE FROM notifications
          WHERE lu = TRUE AND date_creation < now() - ($1 || ' days')::interval
          RETURNING 1
       )
       SELECT count(*)::text AS count FROM del`,
      [days],
    );
    return row ? Number(row.count) : 0;
  },
};
