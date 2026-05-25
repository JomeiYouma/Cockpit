import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE whatsapp_chats (
      chat_id          TEXT PRIMARY KEY,
      chat_nom         TEXT,
      est_groupe       BOOLEAN NOT NULL DEFAULT FALSE,
      suivi            BOOLEAN NOT NULL DEFAULT FALSE,
      date_decouverte  TIMESTAMPTZ NOT NULL DEFAULT now(),
      derniere_sync    TIMESTAMPTZ
    );

    CREATE INDEX idx_whatsapp_chats_suivi ON whatsapp_chats (suivi) WHERE suivi = TRUE;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS whatsapp_chats;`);
}
