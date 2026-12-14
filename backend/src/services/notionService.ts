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

/** Extracts the title of a database page (property of type "title", variable name). */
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
 * Recursively walks the sub-pages of a root page via blocks.children.list.
 * Detects `child_page` blocks and collects their IDs + titles.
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
      // Recursion: the sub-page may have sub-pages of its own.
      const nested = await collectChildPages(block.id, depth - 1);
      out.push(...nested);
    }
    cursor = resp.has_more ? (resp.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return out;
}

/** Fetches a page's metadata (icon, url, last_edited_time). */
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

/** Fetches the rendered markdown of a page (walks the blocks). */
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
  logger.info({ count: children.length }, 'Notion: sub-pages collected');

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
   * Incremental sync. Dispatches by mode:
   * - page-hierarchy: recursive walk of the sub-pages of a root page.
   * - database: queries the database and iterates over its entries.
   * Skipped if last_edited_time is unchanged in the cache.
   */
  async sync(): Promise<{ synced: number; skipped: number }> {
    init();
    const mode = getMode();
    if (mode === 'disabled' || !client || !n2m) {
      logger.info('Notion sync skipped (missing token or source)');
      return { synced: 0, skipped: 0 };
    }
    if (syncing) {
      logger.info('Notion sync already running, skipping');
      return { synced: 0, skipped: 0 };
    }

    syncing = true;
    try {
      const result =
        mode === 'page-hierarchy' ? await syncPageHierarchy() : await syncDatabase();
      lastSync = new Date();
      logger.info({ ...result, mode }, 'Notion sync finished');
      return result;
    } catch (err) {
      logger.error({ err }, 'Notion sync failed');
      throw err;
    } finally {
      syncing = false;
    }
  },
};
