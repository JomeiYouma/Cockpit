import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE notion_pages (
      id_page             TEXT PRIMARY KEY,
      titre               TEXT NOT NULL DEFAULT '(sans titre)',
      icon_emoji          TEXT,
      url                 TEXT NOT NULL,
      markdown_cache      TEXT NOT NULL DEFAULT '',
      last_edited_time    TIMESTAMPTZ NOT NULL,
      date_sync           TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_notion_pages_last_edited ON notion_pages (last_edited_time DESC);
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS notion_pages;`);
}
