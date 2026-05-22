import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE email_accounts
      ADD COLUMN smtp_host   TEXT,
      ADD COLUMN smtp_port   INTEGER,
      ADD COLUMN smtp_secure BOOLEAN;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE email_accounts
      DROP COLUMN IF EXISTS smtp_host,
      DROP COLUMN IF EXISTS smtp_port,
      DROP COLUMN IF EXISTS smtp_secure;
  `);
}
