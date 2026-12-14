import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Local cache of Google Calendar events. Avoids a live call on every
 * calendar load (2-5 s server-side, visibly slow in the UI).
 * A cron job refreshes it regularly; reads go to this table.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE evenements_externes (
      id_evenement_externe BIGSERIAL PRIMARY KEY,
      id_account           BIGINT NOT NULL REFERENCES email_accounts(id_account) ON DELETE CASCADE,
      external_id          TEXT NOT NULL,
      summary              TEXT,
      description          TEXT,
      location             TEXT,
      start_time           TIMESTAMPTZ,
      end_time             TIMESTAMPTZ,
      all_day              BOOLEAN NOT NULL DEFAULT FALSE,
      html_link            TEXT,
      hangout_link         TEXT,
      organizer            TEXT,
      attendees            JSONB NOT NULL DEFAULT '[]'::jsonb,
      status               TEXT,
      date_sync            TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (id_account, external_id)
    );

    -- Vue mensuelle/hebdo : filtre par compte + plage de dates.
    CREATE INDEX idx_evenements_externes_account_start
      ON evenements_externes (id_account, start_time);
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS evenements_externes;`);
}
