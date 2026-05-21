import type { MigrationBuilder } from 'node-pg-migrate';

/**
 * Phase B du pivot Cockpit : auth user/mdp à la place de Google SSO.
 *
 * Le login se fait désormais par email + mot de passe (hash argon2id).
 * Google OAuth est conservé pour les intégrations (Gmail, Calendar…), via
 * `/api/integrations/google/*` — plus pour l'authentification.
 *
 * Note : `google_sub` reste, c'est juste le sub du compte Google lié au user
 * (utile pour identifier l'identité, pas pour le login).
 */
export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE users
      ADD COLUMN mot_de_passe_hash TEXT;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE users
      DROP COLUMN IF EXISTS mot_de_passe_hash;
  `);
}
