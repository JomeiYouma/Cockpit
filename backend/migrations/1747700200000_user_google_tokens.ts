import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE users
      ADD COLUMN google_refresh_token TEXT,
      ADD COLUMN google_access_token  TEXT,
      ADD COLUMN google_token_expiry  TIMESTAMPTZ;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE users
      DROP COLUMN IF EXISTS google_refresh_token,
      DROP COLUMN IF EXISTS google_access_token,
      DROP COLUMN IF EXISTS google_token_expiry;
  `);
}
