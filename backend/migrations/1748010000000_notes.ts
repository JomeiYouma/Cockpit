import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE notes (
      id_note               BIGSERIAL PRIMARY KEY,
      id_user               BIGINT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
      titre                 TEXT NOT NULL,
      contenu_markdown      TEXT NOT NULL DEFAULT '',
      tags                  JSONB NOT NULL DEFAULT '[]'::jsonb,
      contact_associe       BIGINT REFERENCES contacts(id_contact)         ON DELETE SET NULL,
      organisation_associee BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      projet_associe        BIGINT REFERENCES projets(id_projet)           ON DELETE SET NULL,
      tache_associee        BIGINT REFERENCES taches(id_tache)             ON DELETE SET NULL,
      actif                 BOOLEAN NOT NULL DEFAULT TRUE,
      date_creation         TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj              TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_notes_user_maj      ON notes (id_user, date_maj DESC);
    CREATE INDEX idx_notes_contact       ON notes (contact_associe)       WHERE contact_associe IS NOT NULL;
    CREATE INDEX idx_notes_organisation  ON notes (organisation_associee) WHERE organisation_associee IS NOT NULL;
    CREATE INDEX idx_notes_projet        ON notes (projet_associe)        WHERE projet_associe IS NOT NULL;
    CREATE INDEX idx_notes_tache         ON notes (tache_associee)        WHERE tache_associee IS NOT NULL;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS notes;`);
}
