import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    -- Overrides admin sur les champs natifs (label, visible, required, ordre)
    -- Une ligne par entité, JSON keyed by field key.
    CREATE TABLE entity_schemas (
      entity_type      TEXT PRIMARY KEY,
      field_overrides  JSONB NOT NULL DEFAULT '{}'::jsonb,
      date_maj         TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    -- Champs custom ajoutés par les admins
    CREATE TABLE custom_fields (
      id_field      BIGSERIAL PRIMARY KEY,
      entity_type   TEXT NOT NULL,
      field_key     TEXT NOT NULL,
      label         TEXT NOT NULL,
      type_field    TEXT NOT NULL CHECK (type_field IN ('text','textarea','number','date','boolean','select')),
      options       JSONB,
      required      BOOLEAN NOT NULL DEFAULT FALSE,
      ordre         INTEGER NOT NULL DEFAULT 0,
      date_creation TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (entity_type, field_key)
    );
    CREATE INDEX idx_custom_fields_entity ON custom_fields (entity_type, ordre);

    -- Stockage des valeurs custom sur chaque entité principale
    ALTER TABLE contacts      ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE organisations ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE projets       ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE interactions  ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE actions       ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE evenements    ADD COLUMN custom_data JSONB NOT NULL DEFAULT '{}'::jsonb;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE contacts      DROP COLUMN IF EXISTS custom_data;
    ALTER TABLE organisations DROP COLUMN IF EXISTS custom_data;
    ALTER TABLE projets       DROP COLUMN IF EXISTS custom_data;
    ALTER TABLE interactions  DROP COLUMN IF EXISTS custom_data;
    ALTER TABLE actions       DROP COLUMN IF EXISTS custom_data;
    ALTER TABLE evenements    DROP COLUMN IF EXISTS custom_data;
    DROP TABLE IF EXISTS custom_fields;
    DROP TABLE IF EXISTS entity_schemas;
  `);
}
