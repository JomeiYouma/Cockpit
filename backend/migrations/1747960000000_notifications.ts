import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE notifications (
      id_notification BIGSERIAL PRIMARY KEY,
      id_user         BIGINT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
      type            TEXT NOT NULL DEFAULT 'systeme',
      titre           TEXT NOT NULL,
      corps           TEXT,
      lien            TEXT,
      lu              BOOLEAN NOT NULL DEFAULT FALSE,
      date_creation   TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_notifications_user   ON notifications (id_user, date_creation DESC);
    CREATE INDEX idx_notifications_unread ON notifications (id_user, lu) WHERE lu = FALSE;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS notifications;`);
}
