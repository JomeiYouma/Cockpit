import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Fige 5 colonnes TEXT libres en vrais PG ENUM pour éviter la dérive des
 * valeurs avec le temps (cf PROJET.md §9). Les colonnes ciblées :
 *   - projets.phase_projet
 *   - contacts_projets.niveau_interet
 *   - contacts_projets.statut_lien
 *   - organisations_projets.statut_relation
 *   - mailing_segments.type_segment
 *
 * Pré-requis : audit préalable a confirmé 0 valeur existante (DB vide ou
 * jamais utilisée). Si des données existent au moment de l'exécution, la
 * migration plantera sur la conversion — il faudra alors normaliser en
 * amont.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TYPE phase_projet AS ENUM (
      'ideation',
      'cadrage',
      'actif',
      'pause',
      'bilan',
      'archive'
    );

    CREATE TYPE niveau_interet AS ENUM (
      'faible',
      'moyen',
      'fort',
      'partenaire'
    );

    CREATE TYPE statut_lien_contact_projet AS ENUM (
      'prospect',
      'actif',
      'inactif',
      'archive'
    );

    CREATE TYPE statut_relation_organisation_projet AS ENUM (
      'prospect',
      'contact_etabli',
      'partenaire_actif',
      'partenaire_inactif',
      'archive'
    );

    CREATE TYPE type_segment AS ENUM (
      'newsletter_generale',
      'programme',
      'evenementiel',
      'partenaires',
      'presse'
    );

    ALTER TABLE projets
      ALTER COLUMN phase_projet TYPE phase_projet
      USING phase_projet::phase_projet;

    ALTER TABLE contacts_projets
      ALTER COLUMN niveau_interet TYPE niveau_interet
      USING niveau_interet::niveau_interet;

    ALTER TABLE contacts_projets
      ALTER COLUMN statut_lien TYPE statut_lien_contact_projet
      USING statut_lien::statut_lien_contact_projet;

    ALTER TABLE organisations_projets
      ALTER COLUMN statut_relation TYPE statut_relation_organisation_projet
      USING statut_relation::statut_relation_organisation_projet;

    ALTER TABLE mailing_segments
      ALTER COLUMN type_segment TYPE type_segment
      USING type_segment::type_segment;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    ALTER TABLE projets               ALTER COLUMN phase_projet     TYPE TEXT;
    ALTER TABLE contacts_projets      ALTER COLUMN niveau_interet   TYPE TEXT;
    ALTER TABLE contacts_projets      ALTER COLUMN statut_lien      TYPE TEXT;
    ALTER TABLE organisations_projets ALTER COLUMN statut_relation  TYPE TEXT;
    ALTER TABLE mailing_segments      ALTER COLUMN type_segment     TYPE TEXT;

    DROP TYPE IF EXISTS phase_projet;
    DROP TYPE IF EXISTS niveau_interet;
    DROP TYPE IF EXISTS statut_lien_contact_projet;
    DROP TYPE IF EXISTS statut_relation_organisation_projet;
    DROP TYPE IF EXISTS type_segment;
  `);
}
