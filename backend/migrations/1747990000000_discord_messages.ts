import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE discord_messages (
      id_discord_message BIGSERIAL PRIMARY KEY,
      message_id         TEXT NOT NULL UNIQUE,
      channel_id         TEXT NOT NULL,
      channel_nom        TEXT,
      guild_nom          TEXT,
      auteur_id          TEXT,
      auteur_nom         TEXT,
      contenu            TEXT,
      est_dm             BOOLEAN NOT NULL DEFAULT FALSE,
      has_attachments    BOOLEAN NOT NULL DEFAULT FALSE,
      date_message       TIMESTAMPTZ,
      lu                 BOOLEAN NOT NULL DEFAULT FALSE,
      date_creation      TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_discord_messages_date   ON discord_messages (date_message DESC);
    CREATE INDEX idx_discord_messages_unread ON discord_messages (lu) WHERE lu = FALSE;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS discord_messages;`);
}
