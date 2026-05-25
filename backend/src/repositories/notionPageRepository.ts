import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
import type { NotionPage, UpsertNotionPageInput } from '../domain/notionPage';

const COLS = `
  id_page, titre, icon_emoji, url, markdown_cache, last_edited_time, date_sync
`;

export const notionPageRepository = {
  async findById(idPage: string): Promise<NotionPage | null> {
    return queryOne<NotionPage>(
      `SELECT ${COLS} FROM notion_pages WHERE id_page = $1`,
      [idPage],
    );
  },

  /** Liste les pages connues, plus récemment éditées en premier. */
  async list(limit = 100): Promise<NotionPage[]> {
    return query<NotionPage>(
      `SELECT ${COLS} FROM notion_pages ORDER BY last_edited_time DESC LIMIT $1`,
      [limit],
    );
  },

  /** Upsert (INSERT ON CONFLICT) — utilisé par le job de sync. */
  async upsert(input: UpsertNotionPageInput): Promise<NotionPage> {
    try {
      const row = await queryOne<NotionPage>(
        `INSERT INTO notion_pages
           (id_page, titre, icon_emoji, url, markdown_cache, last_edited_time)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id_page) DO UPDATE
           SET titre            = EXCLUDED.titre,
               icon_emoji       = EXCLUDED.icon_emoji,
               url              = EXCLUDED.url,
               markdown_cache   = EXCLUDED.markdown_cache,
               last_edited_time = EXCLUDED.last_edited_time,
               date_sync        = now()
         RETURNING ${COLS}`,
        [
          input.idPage,
          input.titre,
          input.iconEmoji ?? null,
          input.url,
          input.markdownCache,
          input.lastEditedTime,
        ],
      );
      if (!row) throw new InternalError('UPSERT notion_pages a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  /** Date de la dernière édition connue — pour faire un incrémental sync. */
  async lastKnownEdit(): Promise<Date | null> {
    const row = await queryOne<{ lastEditedTime: Date }>(
      `SELECT last_edited_time FROM notion_pages ORDER BY last_edited_time DESC LIMIT 1`,
    );
    return row?.lastEditedTime ?? null;
  },
};
