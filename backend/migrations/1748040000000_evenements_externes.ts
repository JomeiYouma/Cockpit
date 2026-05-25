import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Cache local des événements Google Calendar. Évite l'appel live à chaque
 * chargement du calendrier (2-5s côté serveur, lenteur visible UX).
 * Un cron repopule régulièrement ; la lecture est faite dans cette table.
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
