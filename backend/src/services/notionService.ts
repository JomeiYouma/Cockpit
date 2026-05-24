import { Client, isFullPage } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { notionPageRepository } from '../repositories/notionPageRepository';
import type { NotionPage } from '../domain/notionPage';

type Mode = 'database' | 'page-hierarchy' | 'disabled';

interface NotionStatus {
  configured: boolean;
  mode: Mode;
  sourceId: string | null;
  lastSync: Date | null;
  syncing: boolean;
}

let client: Client | null = null;
let n2m: NotionToMarkdown | null = null;
let syncing = false;
let lastSync: Date | null = null;

const WALK_MAX_DEPTH = 8;

function init(): void {
  if (client) return;
  if (!env.NOTION_TOKEN) return;
  client = new Client({ auth: env.NOTION_TOKEN });
  n2m = new NotionToMarkdown({ notionClient: client });
}

function getMode(): Mode {
  if (!env.NOTION_TOKEN) return 'disabled';
  if (env.NOTION_ROOT_PAGE_ID) return 'page-hierarchy';
  if (env.NOTION_DATABASE_ID) return 'database';
  return 'disabled';
}

/** Extrait le titre d'une page DB (propriété de type "title", nom variable). */
function extractDbTitle(page: { properties: Record<string, unknown> }): string {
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

/**
 * Walk récursivement les sous-pages d'une page racine via blocks.children.list.
 * Détecte les blocks `child_page` et collecte leurs IDs + titres.
 */
async function collectChildPages(
  rootId: string,
  depth = WALK_MAX_DEPTH,
): Promise<Array<{ id: string; titleFromBlock: string }>> {
  if (!client) return [];
  if (depth <= 0) return [];
  const out: Array<{ id: string; titleFromBlock: string }> = [];
  let cursor: string | undefined;
  do {
    const resp = await client.blocks.children.list({
      block_id: rootId,
      start_cursor: cursor,
      page_size: 100,
    });
    for (const block of resp.results) {
      if (!('type' in block) || block.type !== 'child_page') continue;
      const childPage = (block as unknown as { child_page: { title: string } })
        .child_page;
      out.push({ id: block.id, titleFromBlock: childPage.title });
      // Récursion : la sous-page peut elle-même avoir des sous-pages.
      const nested = await collectChildPages(block.id, depth - 1);
      out.push(...nested);
    }
    cursor = resp.has_more ? (resp.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return out;
}

/** Fetch la metadata d'une page (icône, url, last_edited_time). */
async function getPageMeta(pageId: string): Promise<
  | {
      lastEdited: Date;
      url: string;
      iconEmoji: string | null;
    }
  | null
> {
  if (!client) return null;
  const p = await client.pages.retrieve({ page_id: pageId });
  if (!isFullPage(p)) return null;
  return {
    lastEdited: new Date(p.last_edited_time),
    url: p.url,
    iconEmoji: extractIconEmoji(p as never),
  };
}

/** Récupère le markdown rendu d'une page (walk des blocks). */
async function renderPageMarkdown(pageId: string): Promise<string> {
  if (!n2m) return '';
  const mdblocks = await n2m.pageToMarkdown(pageId);
  const out = n2m.toMarkdownString(mdblocks);
  return typeof out === 'string' ? out : (out.parent ?? '');
}

async function syncDatabase(): Promise<{ synced: number; skipped: number }> {
  if (!client || !env.NOTION_DATABASE_ID) return { synced: 0, skipped: 0 };
  let synced = 0;
  let skipped = 0;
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
      if (existing && existing.lastEditedTime.getTime() === lastEdited.getTime()) {
        skipped++;
        continue;
      }
      const markdown = await renderPageMarkdown(page.id);
      await notionPageRepository.upsert({
        idPage: page.id,
        titre: extractDbTitle(page as never),
        iconEmoji: extractIconEmoji(page as never),
        url: page.url,
        markdownCache: markdown,
        lastEditedTime: lastEdited,
      });
      synced++;
    }
    cursor = resp.has_more ? (resp.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return { synced, skipped };
}

async function syncPageHierarchy(): Promise<{ synced: number; skipped: number }> {
  if (!client || !env.NOTION_ROOT_PAGE_ID) return { synced: 0, skipped: 0 };
  let synced = 0;
  let skipped = 0;

  const children = await collectChildPages(env.NOTION_ROOT_PAGE_ID);
  logger.info({ count: children.length }, 'Notion : sous-pages collectées');

  for (const { id, titleFromBlock } of children) {
    const meta = await getPageMeta(id);
    if (!meta) {
      skipped++;
      continue;
    }
    const existing = await notionPageRepository.findById(id);
    if (existing && existing.lastEditedTime.getTime() === meta.lastEdited.getTime()) {
      skipped++;
      continue;
    }
    const markdown = await renderPageMarkdown(id);
    await notionPageRepository.upsert({
      idPage: id,
      titre: titleFromBlock || '(sans titre)',
      iconEmoji: meta.iconEmoji,
      url: meta.url,
      markdownCache: markdown,
      lastEditedTime: meta.lastEdited,
    });
    synced++;
  }
  return { synced, skipped };
}

export const notionService = {
  getStatus(): NotionStatus {
    const mode = getMode();
    return {
      configured: mode !== 'disabled',
      mode,
      sourceId:
        mode === 'page-hierarchy'
          ? env.NOTION_ROOT_PAGE_ID ?? null
          : mode === 'database'
            ? env.NOTION_DATABASE_ID ?? null
            : null,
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
   * Sync incrémental. Dispatch selon le mode :
   * - page-hierarchy : walk récursif des sous-pages d'une page racine.
   * - database : query la DB et itère sur les entrées.
   * Skip si last_edited_time inchangé en cache.
   */
  async sync(): Promise<{ synced: number; skipped: number }> {
    init();
    const mode = getMode();
    if (mode === 'disabled' || !client || !n2m) {
      logger.info('Sync Notion skippé (token ou source manquant)');
      return { synced: 0, skipped: 0 };
    }
    if (syncing) {
      logger.info('Sync Notion déjà en cours — skip');
      return { synced: 0, skipped: 0 };
    }

    syncing = true;
    try {
      const result =
        mode === 'page-hierarchy' ? await syncPageHierarchy() : await syncDatabase();
      lastSync = new Date();
      logger.info({ ...result, mode }, 'Sync Notion terminée');
      return result;
    } catch (err) {
      logger.error({ err }, 'Échec sync Notion');
      throw err;
    } finally {
      syncing = false;
    }
  },
};
