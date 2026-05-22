import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE documents (
      id_document           BIGSERIAL PRIMARY KEY,
      nom                   TEXT NOT NULL,
      description           TEXT,
      categorie             TEXT,
      nom_fichier           TEXT NOT NULL,
      chemin_stockage       TEXT NOT NULL,
      type_mime             TEXT,
      taille_octets         BIGINT NOT NULL DEFAULT 0,
      contact_associe       BIGINT REFERENCES contacts(id_contact)        ON DELETE SET NULL,
      organisation_associee BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      projet_associe        BIGINT REFERENCES projets(id_projet)          ON DELETE SET NULL,
      evenement_associe     BIGINT REFERENCES evenements(id_evenement)    ON DELETE SET NULL,
      uploaded_by           BIGINT REFERENCES users(id_user)              ON DELETE SET NULL,
      date_creation         TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_documents_date        ON documents (date_creation DESC);
    CREATE INDEX idx_documents_contact     ON documents (contact_associe)       WHERE contact_associe IS NOT NULL;
    CREATE INDEX idx_documents_organisation ON documents (organisation_associee) WHERE organisation_associee IS NOT NULL;
    CREATE INDEX idx_documents_projet      ON documents (projet_associe)        WHERE projet_associe IS NOT NULL;
    CREATE INDEX idx_documents_evenement   ON documents (evenement_associe)     WHERE evenement_associe IS NOT NULL;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`DROP TABLE IF EXISTS documents;`);
}
