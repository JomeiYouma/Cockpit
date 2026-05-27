import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Étend `evenements` pour porter aussi les visios / RDV :
 *  - `all_day` + DATE → TIMESTAMPTZ pour gérer un horaire de début/fin précis
 *  - `lien_visio` : URL Meet/Zoom (le champ `lieu` reste pour la localisation physique)
 *  - Nouvelle table jointure `evenement_organisations` (M:N) avec rôle
 *    « organisateur » ou « participant ».
 *
 * Le type_evenement reste TEXT (la contrainte se fait via Zod côté API) — les
 * lignes legacy free-text ne sont pas backfillées, elles s'affichent telles
 * quelles tant qu'on ne les édite pas.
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
  // ALTER back en DATE est intentionnellement lossy sur l'heure (down sémantique).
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
