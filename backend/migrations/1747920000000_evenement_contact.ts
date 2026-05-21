import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE evenement_contact (
      id_evenement_contact BIGSERIAL PRIMARY KEY,
      evenement     BIGINT NOT NULL REFERENCES evenements(id_evenement) ON DELETE CASCADE,
      contact       BIGINT NOT NULL REFERENCES contacts(id_contact)    ON DELETE CASCADE,
      role          TEXT,
      notes         TEXT,
      date_creation TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (evenement, contact)
    );

    CREATE INDEX idx_evenement_contact_evenement ON evenement_contact (evenement);
    CREATE INDEX idx_evenement_contact_contact   ON evenement_contact (contact);
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS evenement_contact;
  `);
}
