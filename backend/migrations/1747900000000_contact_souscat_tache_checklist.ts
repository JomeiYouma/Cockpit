import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE contacts
      ADD COLUMN sous_categorie TEXT;

    ALTER TABLE taches
      ADD COLUMN checklist TEXT;

    CREATE INDEX IF NOT EXISTS idx_contacts_sous_categorie
      ON contacts (sous_categorie)
      WHERE sous_categorie IS NOT NULL;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_contacts_sous_categorie;
    ALTER TABLE taches DROP COLUMN IF EXISTS checklist;
    ALTER TABLE contacts DROP COLUMN IF EXISTS sous_categorie;
  `);
}
