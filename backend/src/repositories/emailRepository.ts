import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
import type {
  EmailMessage,
  EmailThread,
  EmailThreadWithAccount,
  ListThreadsFilters,
} from '../domain/emailMessage';
import type { EmailCategorie } from '../domain/emailAccount';
import type { PaginatedResult } from '../domain/common';

const THREAD_COLS = `
  id_thread, id_account, external_id, subject, snippet, date_dernier,
  nb_messages, lu, important, categorie, labels, contact_associe, date_sync
`;

const MESSAGE_COLS = `
  id_message, id_thread, id_account, external_id, from_email, from_name,
  to_emails, cc_emails, subject, date_message, snippet, lu, categorie,
  labels, body_text, body_html, has_attachments, contact_associe, date_sync
`;

export interface UpsertThreadInput {
  idAccount: number;
  externalId: string;
  subject: string | null;
  snippet: string | null;
  dateDernier: Date | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  categorie: EmailCategorie;
  labels: string[];
  contactAssocie?: number | null;
}

export interface UpsertMessageInput {
  idThread: number;
  idAccount: number;
  externalId: string;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  lu: boolean;
  categorie: EmailCategorie;
  labels: string[];
  hasAttachments: boolean;
  contactAssocie?: number | null;
}

export const emailRepository = {
  /**
   * Liste les threads d'un utilisateur (tous comptes confondus, ou filtré par
   * compte / sphère / catégorie). Joint email_accounts pour scoper au user.
   */
  async listThreads(
    userId: number,
    filters: ListThreadsFilters,
  ): Promise<PaginatedResult<EmailThreadWithAccount>> {
    const where: string[] = ['a.id_user = $1'];
    const params: unknown[] = [userId];
    let i = 2;

    if (filters.idAccount !== undefined) {
      where.push(`t.id_account = $${i++}`);
      params.push(filters.idAccount);
    }
    if (filters.sphere) {
      where.push(`a.sphere = $${i++}`);
      params.push(filters.sphere);
    }
    if (filters.categorie) {
      where.push(`t.categorie = $${i++}`);
      params.push(filters.categorie);
    }
    if (filters.unreadOnly) where.push(`t.lu = FALSE`);
    if (filters.contactAssocie !== undefined) {
      where.push(`t.contact_associe = $${i++}`);
      params.push(filters.contactAssocie);
    }
    if (filters.q) {
      where.push(`(t.subject ILIKE $${i} OR t.snippet ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count
         FROM email_threads t
         JOIN email_accounts a ON a.id_account = t.id_account
         ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<EmailThreadWithAccount>(
      `SELECT
         t.id_thread        AS "idThread",
         t.id_account       AS "idAccount",
         t.external_id      AS "externalId",
         t.subject, t.snippet,
         t.date_dernier     AS "dateDernier",
         t.nb_messages      AS "nbMessages",
         t.lu, t.important, t.categorie, t.labels,
         t.contact_associe  AS "contactAssocie",
         t.date_sync        AS "dateSync",
         a.email            AS "accountEmail",
         a.sphere           AS "accountSphere"
       FROM email_threads t
       JOIN email_accounts a ON a.id_account = t.id_account
       ${whereSql}
       ORDER BY t.date_dernier DESC NULLS LAST
       LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  /** Compte les threads non lus par catégorie pour un user (badges d'onglets). */
  async countUnreadByCategorie(
    userId: number,
    filters: { idAccount?: number; sphere?: string },
  ): Promise<Record<string, number>> {
    const where: string[] = ['a.id_user = $1', 't.lu = FALSE'];
    const params: unknown[] = [userId];
    let i = 2;
    if (filters.idAccount !== undefined) {
      where.push(`t.id_account = $${i++}`);
      params.push(filters.idAccount);
    }
    if (filters.sphere) {
      where.push(`a.sphere = $${i++}`);
      params.push(filters.sphere);
    }
    const rows = await query<{ categorie: string; count: string }>(
      `SELECT t.categorie, count(*)::text AS count
         FROM email_threads t
         JOIN email_accounts a ON a.id_account = t.id_account
        WHERE ${where.join(' AND ')}
        GROUP BY t.categorie`,
      params,
    );
    const out: Record<string, number> = {};
    for (const r of rows) out[r.categorie] = Number(r.count);
    return out;
  },

  /** Renvoie un thread si et seulement s'il appartient au user. */
  async findThreadOwned(idThread: number, userId: number): Promise<EmailThread | null> {
    return queryOne<EmailThread>(
      `SELECT ${THREAD_COLS.split(',').map((c) => `t.${c.trim()}`).join(', ')}
         FROM email_threads t
         JOIN email_accounts a ON a.id_account = t.id_account
        WHERE t.id_thread = $1 AND a.id_user = $2`,
      [idThread, userId],
    );
  },

  async listMessagesForThread(idThread: number): Promise<EmailMessage[]> {
    return query<EmailMessage>(
      `SELECT ${MESSAGE_COLS} FROM email_messages
        WHERE id_thread = $1
        ORDER BY date_message ASC NULLS LAST`,
      [idThread],
    );
  },

  async findMessageOwned(idMessage: number, userId: number): Promise<EmailMessage | null> {
    return queryOne<EmailMessage>(
      `SELECT ${MESSAGE_COLS.split(',').map((c) => `m.${c.trim()}`).join(', ')}
         FROM email_messages m
         JOIN email_accounts a ON a.id_account = m.id_account
        WHERE m.id_message = $1 AND a.id_user = $2`,
      [idMessage, userId],
    );
  },

  /** Trouve un message par (id_account, external_id) — utilisé après upsert IMAP. */
  async findMessageByExternal(
    idAccount: number,
    externalId: string,
  ): Promise<EmailMessage | null> {
    return queryOne<EmailMessage>(
      `SELECT ${MESSAGE_COLS} FROM email_messages
        WHERE id_account = $1 AND external_id = $2`,
      [idAccount, externalId],
    );
  },

  /** Upsert d'un thread par (id_account, external_id). Renvoie la ligne. */
  async upsertThread(input: UpsertThreadInput): Promise<EmailThread> {
    try {
      const row = await queryOne<EmailThread>(
        `INSERT INTO email_threads
           (id_account, external_id, subject, snippet, date_dernier, nb_messages,
            lu, important, categorie, labels, contact_associe)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::email_categorie, $10::jsonb, $11)
         ON CONFLICT (id_account, external_id) DO UPDATE SET
           subject         = EXCLUDED.subject,
           snippet         = EXCLUDED.snippet,
           date_dernier    = EXCLUDED.date_dernier,
           nb_messages     = EXCLUDED.nb_messages,
           lu              = EXCLUDED.lu,
           important       = EXCLUDED.important,
           categorie       = EXCLUDED.categorie,
           labels          = EXCLUDED.labels,
           contact_associe = COALESCE(EXCLUDED.contact_associe, email_threads.contact_associe),
           date_sync       = now()
         RETURNING ${THREAD_COLS}`,
        [
          input.idAccount,
          input.externalId,
          input.subject,
          input.snippet,
          input.dateDernier,
          input.nbMessages,
          input.lu,
          input.important,
          input.categorie,
          JSON.stringify(input.labels),
          input.contactAssocie ?? null,
        ],
      );
      if (!row) throw new InternalError('UPSERT email_thread a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async upsertMessage(input: UpsertMessageInput): Promise<void> {
    try {
      await queryOne(
        `INSERT INTO email_messages
           (id_thread, id_account, external_id, from_email, from_name, to_emails,
            cc_emails, subject, date_message, snippet, lu, categorie, labels,
            has_attachments, contact_associe)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11,
                 $12::email_categorie, $13::jsonb, $14, $15)
         ON CONFLICT (id_account, external_id) DO UPDATE SET
           lu              = EXCLUDED.lu,
           categorie       = EXCLUDED.categorie,
           labels          = EXCLUDED.labels,
           contact_associe = COALESCE(EXCLUDED.contact_associe, email_messages.contact_associe),
           date_sync       = now()`,
        [
          input.idThread,
          input.idAccount,
          input.externalId,
          input.fromEmail,
          input.fromName,
          JSON.stringify(input.toEmails),
          JSON.stringify(input.ccEmails),
          input.subject,
          input.dateMessage,
          input.snippet,
          input.lu,
          input.categorie,
          JSON.stringify(input.labels),
          input.hasAttachments,
          input.contactAssocie ?? null,
        ],
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async setMessageBody(
    idMessage: number,
    bodyText: string | null,
    bodyHtml: string | null,
    hasAttachments: boolean,
  ): Promise<void> {
    await queryOne(
      `UPDATE email_messages
          SET body_text = $2, body_html = $3, has_attachments = $4
        WHERE id_message = $1`,
      [idMessage, bodyText, bodyHtml, hasAttachments],
    );
  },

  async setThreadRead(idThread: number, lu: boolean): Promise<void> {
    await queryOne(`UPDATE email_threads SET lu = $2 WHERE id_thread = $1`, [idThread, lu]);
    await queryOne(`UPDATE email_messages SET lu = $2 WHERE id_thread = $1`, [idThread, lu]);
  },

  /**
   * Supprime un thread (et en cascade ses messages via ON DELETE CASCADE).
   */
  async deleteThread(idThread: number): Promise<void> {
    await queryOne(`DELETE FROM email_threads WHERE id_thread = $1`, [idThread]);
  },
};
