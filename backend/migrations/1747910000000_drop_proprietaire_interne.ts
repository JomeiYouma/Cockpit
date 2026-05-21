import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE contacts DROP COLUMN IF EXISTS proprietaire_interne;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE contacts
      ADD COLUMN proprietaire_interne BIGINT REFERENCES users(id_user) ON DELETE SET NULL;
  `);
}
