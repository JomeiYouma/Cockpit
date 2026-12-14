import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Extends `evenements` so it can also hold video calls / meetings:
 *  - `all_day` + DATE → TIMESTAMPTZ to store a precise start/end time
 *  - `lien_visio`: Meet/Zoom URL (`lieu` remains the physical location)
 *  - New `evenement_organisations` join table (M:N) with a role,
 *    "organisateur" or "participant".
 *
 * type_evenement stays TEXT (the constraint is enforced by Zod in the API);
 * legacy free-text rows are not backfilled, they are displayed as-is until
 * they are edited.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE evenements ADD COLUMN all_day BOOLEAN NOT NULL DEFAULT true;

    ALTER TABLE evenements
      ALTER COLUMN date_debut TYPE TIMESTAMPTZ
        USING (date_debut::timestamp AT TIME ZONE 'Europe/Paris');
    ALTER TABLE evenements
      ALTER COLUMN date_fin TYPE TIMESTAMPTZ
        USING (date_fin::timestamp AT TIME ZONE 'Europe/Paris');

    ALTER TABLE evenements ADD COLUMN lien_visio TEXT;

    CREATE TABLE evenement_organisations (
      id_evenement_organisations BIGSERIAL PRIMARY KEY,
      evenement     BIGINT NOT NULL REFERENCES evenements(id_evenement)       ON DELETE CASCADE,
      organisation  BIGINT NOT NULL REFERENCES organisations(id_organisation) ON DELETE CASCADE,
      role          TEXT NOT NULL CHECK (role IN ('organisateur', 'participant')),
      notes         TEXT,
      date_creation TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (evenement, organisation, role)
    );

    CREATE INDEX idx_evenement_organisations_evenement
      ON evenement_organisations (evenement);
    CREATE INDEX idx_evenement_organisations_organisation
      ON evenement_organisations (organisation);
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  // Altering back to DATE intentionally drops the time (lossy down migration).
  pgm.sql(`
    DROP TABLE IF EXISTS evenement_organisations;
    ALTER TABLE evenements DROP COLUMN IF EXISTS lien_visio;
    ALTER TABLE evenements
      ALTER COLUMN date_debut TYPE DATE
        USING (date_debut::date);
    ALTER TABLE evenements
      ALTER COLUMN date_fin TYPE DATE
        USING (date_fin::date);
    ALTER TABLE evenements DROP COLUMN IF EXISTS all_day;
  `);
}
