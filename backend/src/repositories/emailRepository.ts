import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  EmailMessage,
  EmailThread,
  ListThreadsFilters,
} from '../domain/emailMessage';
import type { PaginatedResult } from '../domain/common';

const THREAD_COLS = `
  id_thread, id_user, subject, snippet, date_dernier, nb_messages,
  lu, important, labels, contact_associe, date_sync
`;

const MESSAGE_COLS = `
  id_message, id_thread, id_user, from_email, from_name, to_emails, cc_emails,
  subject, date_message, snippet, lu, labels, body_text, body_html,
  has_attachments, contact_associe, date_sync
`;

export interface UpsertThreadInput {
  idThread: string;
  idUser: number;
  subject: string | null;
  snippet: string | null;
  dateDernier: Date | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  labels: string[];
  contactAssocie?: number | null;
}

export interface UpsertMessageInput {
  idMessage: string;
  idThread: string;
  idUser: number;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  lu: boolean;
  labels: string[];
  bodyText?: string | null;
  bodyHtml?: string | null;
  hasAttachments: boolean;
  contactAssocie?: number | null;
}

export const emailRepository = {
  async listThreads(
    userId: number,
    filters: ListThreadsFilters,
  ): Promise<PaginatedResult<EmailThread>> {
    const where: string[] = ['id_user = $1'];
    const params: unknown[] = [userId];
    let i = 2;

    if (filters.unreadOnly) where.push(`lu = FALSE`);
    if (filters.contactAssocie !== undefined) {
      where.push(`contact_associe = $${i++}`);
      params.push(filters.contactAssocie);
    }
    if (filters.q) {
      where.push(`(subject ILIKE $${i} OR snippet ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM email_threads ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<EmailThread>(
      `SELECT ${THREAD_COLS} FROM email_threads ${whereSql}
        ORDER BY date_dernier DESC NULLS LAST
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async findThreadById(idThread: string, userId: number): Promise<EmailThread | null> {
    return queryOne<EmailThread>(
      `SELECT ${THREAD_COLS} FROM email_threads WHERE id_thread = $1 AND id_user = $2`,
      [idThread, userId],
    );
  },

  async listMessagesForThread(
    idThread: string,
    userId: number,
  ): Promise<EmailMessage[]> {
    return query<EmailMessage>(
      `SELECT ${MESSAGE_COLS} FROM email_messages
        WHERE id_thread = $1 AND id_user = $2
        ORDER BY date_message ASC NULLS LAST`,
      [idThread, userId],
    );
  },

  async findMessageById(idMessage: string, userId: number): Promise<EmailMessage | null> {
    return queryOne<EmailMessage>(
      `SELECT ${MESSAGE_COLS} FROM email_messages
        WHERE id_message = $1 AND id_user = $2`,
      [idMessage, userId],
    );
  },

  async upsertThread(input: UpsertThreadInput): Promise<void> {
    try {
      await queryOne(
        `INSERT INTO email_threads
           (id_thread, id_user, subject, snippet, date_dernier, nb_messages,
            lu, important, labels, contact_associe)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
         ON CONFLICT (id_thread) DO UPDATE SET
           subject         = EXCLUDED.subject,
           snippet         = EXCLUDED.snippet,
           date_dernier    = EXCLUDED.date_dernier,
           nb_messages     = EXCLUDED.nb_messages,
           lu              = EXCLUDED.lu,
           important       = EXCLUDED.important,
           labels          = EXCLUDED.labels,
           contact_associe = COALESCE(EXCLUDED.contact_associe, email_threads.contact_associe),
           date_sync       = now()`,
        [
          input.idThread,
          input.idUser,
          input.subject,
          input.snippet,
          input.dateDernier,
          input.nbMessages,
          input.lu,
          input.important,
          JSON.stringify(input.labels),
          input.contactAssocie ?? null,
        ],
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async upsertMessage(input: UpsertMessageInput): Promise<void> {
    try {
      await queryOne(
        `INSERT INTO email_messages
           (id_message, id_thread, id_user, from_email, from_name, to_emails, cc_emails,
            subject, date_message, snippet, lu, labels, body_text, body_html,
            has_attachments, contact_associe)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11, $12::jsonb,
                 $13, $14, $15, $16)
         ON CONFLICT (id_message) DO UPDATE SET
           lu              = EXCLUDED.lu,
           labels          = EXCLUDED.labels,
           body_text       = COALESCE(EXCLUDED.body_text, email_messages.body_text),
           body_html       = COALESCE(EXCLUDED.body_html, email_messages.body_html),
           contact_associe = COALESCE(EXCLUDED.contact_associe, email_messages.contact_associe),
           date_sync       = now()`,
        [
          input.idMessage,
          input.idThread,
          input.idUser,
          input.fromEmail,
          input.fromName,
          JSON.stringify(input.toEmails),
          JSON.stringify(input.ccEmails),
          input.subject,
          input.dateMessage,
          input.snippet,
          input.lu,
          JSON.stringify(input.labels),
          input.bodyText ?? null,
          input.bodyHtml ?? null,
          input.hasAttachments,
          input.contactAssocie ?? null,
        ],
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async setMessageRead(idMessage: string, userId: number, lu: boolean): Promise<void> {
    await queryOne(
      `UPDATE email_messages SET lu = $3 WHERE id_message = $1 AND id_user = $2`,
      [idMessage, userId, lu],
    );
  },

  async setThreadRead(idThread: string, userId: number, lu: boolean): Promise<void> {
    await queryOne(
      `UPDATE email_threads SET lu = $3 WHERE id_thread = $1 AND id_user = $2`,
      [idThread, userId, lu],
    );
    await queryOne(
      `UPDATE email_messages SET lu = $3 WHERE id_thread = $1 AND id_user = $2`,
      [idThread, userId, lu],
    );
  },

  async setMessageBody(
    idMessage: string,
    userId: number,
    bodyText: string | null,
    bodyHtml: string | null,
  ): Promise<void> {
    await queryOne(
      `UPDATE email_messages
          SET body_text = COALESCE($3, body_text),
              body_html = COALESCE($4, body_html)
        WHERE id_message = $1 AND id_user = $2`,
      [idMessage, userId, bodyText, bodyHtml],
    );
  },

  async lastSyncDate(userId: number): Promise<Date | null> {
    const row = await queryOne<{ max: Date | null }>(
      `SELECT max(date_sync) AS max FROM email_threads WHERE id_user = $1`,
      [userId],
    );
    return row?.max ?? null;
  },
};
