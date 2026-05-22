import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE whatsapp_messages (
      id_whatsapp_message BIGSERIAL PRIMARY KEY,
      message_id          TEXT NOT NULL UNIQUE,
      chat_id             TEXT NOT NULL,
      chat_nom            TEXT,
      auteur_nom          TEXT,
      auteur_numero       TEXT,
      contenu             TEXT,
      est_groupe          BOOLEAN NOT NULL DEFAULT FALSE,
      has_media           BOOLEAN NOT NULL DEFAULT FALSE,
      date_message        TIMESTAMPTZ,
      lu                  BOOLEAN NOT NULL DEFAULT FALSE,
      date_creation       TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_whatsapp_messages_date   ON whatsapp_messages (date_message DESC);
    CREATE INDEX idx_whatsapp_messages_unread ON whatsapp_messages (lu) WHERE lu = FALSE;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS whatsapp_messages;`);
}
