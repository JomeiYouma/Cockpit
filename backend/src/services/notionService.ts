import { Client, isFullPage } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { notionPageRepository } from '../repositories/notionPageRepository';
import type { NotionPage } from '../domain/notionPage';

interface NotionStatus {
  configured: boolean;
  databaseId: string | null;
  lastSync: Date | null;
  syncing: boolean;
}

let client: Client | null = null;
let n2m: NotionToMarkdown | null = null;
let syncing = false;
let lastSync: Date | null = null;

function init(): void {
  if (client) return;
  if (!env.NOTION_TOKEN) return;
  client = new Client({ auth: env.NOTION_TOKEN });
  n2m = new NotionToMarkdown({ notionClient: client });
}

/**
 * Extrait le titre d'une page Notion. Cherche la propriété de type "title"
 * dans la DB (son nom varie d'une DB à l'autre, ex: "Name", "Title", "Nom").
 */
function extractTitle(page: { properties: Record<string, unknown> }): string {
  for (const prop of Object.values(page.properties)) {
    const p = prop as { type?: string; title?: Array<{ plain_text?: string }> };
    if (p.type === 'title' && Array.isArray(p.title)) {
      const text = p.title.map((t) => t.plain_text ?? '').join('').trim();
      if (text) return text;
    }
  }
  return '(sans titre)';
}

function extractIconEmoji(
  page: { icon?: { type?: string; emoji?: string } | null },
): string | null {
  if (page.icon?.type === 'emoji' && page.icon.emoji) return page.icon.emoji;
  return null;
}

export const notionService = {
  getStatus(): NotionStatus {
    return {
      configured: !!env.NOTION_TOKEN && !!env.NOTION_DATABASE_ID,
      databaseId: env.NOTION_DATABASE_ID ?? null,
      lastSync,
      syncing,
    };
  },

  list(limit = 100): Promise<NotionPage[]> {
    return notionPageRepository.list(limit);
  },

  getById(id: string): Promise<NotionPage | null> {
    return notionPageRepository.findById(id);
  },

  /**
   * Sync incrémental : récupère toutes les pages de la DB depuis le
   * dernier `last_edited_time` connu en cache (ou tout si premier run).
   * Convertit chaque page en markdown et upsert le tout.
   */
  async sync(): Promise<{ synced: number; skipped: number }> {
    init();
    if (!client || !n2m) {
      logger.info('NOTION_TOKEN absent — sync Notion skippé');
      return { synced: 0, skipped: 0 };
    }
    if (!env.NOTION_DATABASE_ID) {
      logger.info('NOTION_DATABASE_ID absent — sync Notion skippé');
      return { synced: 0, skipped: 0 };
    }
    if (syncing) {
      logger.info('Sync Notion déjà en cours — skip');
      return { synced: 0, skipped: 0 };
    }

    syncing = true;
    let synced = 0;
    let skipped = 0;
    try {
      let cursor: string | undefined;
      do {
        const resp = await client.databases.query({
          database_id: env.NOTION_DATABASE_ID,
          start_cursor: cursor,
          page_size: 100,
          sorts: [{ timestamp: 'last_edited_time', direction: 'descending' }],
        });

        for (const page of resp.results) {
          if (!isFullPage(page)) {
            skipped++;
            continue;
          }
          const lastEdited = new Date(page.last_edited_time);
          const existing = await notionPageRepository.findById(page.id);
          // Skip si le cache est déjà à jour (même last_edited_time).
          if (existing && existing.lastEditedTime.getTime() === lastEdited.getTime()) {
            skipped++;
            continue;
          }

          const mdblocks = await n2m.pageToMarkdown(page.id);
          const mdString = n2m.toMarkdownString(mdblocks);
          const markdown = typeof mdString === 'string' ? mdString : mdString.parent;

          await notionPageRepository.upsert({
            idPage: page.id,
            titre: extractTitle(page as never),
            iconEmoji: extractIconEmoji(page as never),
            url: page.url,
            markdownCache: markdown ?? '',
            lastEditedTime: lastEdited,
          });
          synced++;
        }
        cursor = resp.has_more ? (resp.next_cursor ?? undefined) : undefined;
      } while (cursor);

      lastSync = new Date();
      logger.info({ synced, skipped }, 'Sync Notion terminée');
      return { synced, skipped };
    } catch (err) {
      logger.error({ err }, 'Échec sync Notion');
      throw err;
    } finally {
      syncing = false;
    }
  },
};
