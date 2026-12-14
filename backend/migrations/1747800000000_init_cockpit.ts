import type { MigrationBuilder } from 'node-pg-migrate';

/**
 * Initial Cockpit migration.
 *
 * Target schema of the pivot from the Atelier 21 CRM to Cockpit (personal tool).
 * Inherits the CRM model (contacts / organisations / projects / interactions /
 * tasks / events / templates) with:
 *   - generic multi-domain vocabulary (work / friend / family / gaming)
 *   - single user at first (users table ready for multiple users)
 *   - username/password auth (argon2id mot_de_passe_hash); Google OAuth kept for integrations
 *   - removal of association-specific concepts (mailing/Sendy, evenements_equipe,
 *     custom_fields, "presse/financeurs/chercheurs" enums)
 *   - `actions` renamed to `taches`, opened up to markdown notes and subtasks
 */
export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    -- ========================================
    -- 0. EXTENSIONS
    -- ========================================
    CREATE EXTENSION IF NOT EXISTS citext;

    -- ========================================
    -- 1. ENUMS
    -- ========================================
    CREATE TYPE role_user AS ENUM ('admin', 'membre', 'lecteur');

    CREATE TYPE priorite AS ENUM ('basse', 'moyenne', 'haute', 'critique');

    -- Catégorie d'un contact : Cockpit mélange usages pro et perso.
    CREATE TYPE categorie_contact AS ENUM ('pro', 'ami', 'famille', 'gaming', 'autre');

    CREATE TYPE statut_contact AS ENUM ('actif', 'inactif', 'a_qualifier', 'archive');

    CREATE TYPE niveau_relation AS ENUM ('froid', 'tiede', 'chaud', 'strategique');

    CREATE TYPE type_organisation AS ENUM (
      'entreprise', 'agence', 'freelance', 'asso', 'collectivite',
      'equipe_gaming', 'autre'
    );

    CREATE TYPE role_contact_projet AS ENUM (
      'client', 'prospect', 'prestataire', 'collaborateur',
      'equipier', 'organisateur', 'participant', 'contact', 'autre'
    );

    CREATE TYPE type_relation_organisation_projet AS ENUM (
      'client', 'prestataire', 'partenaire', 'sponsor', 'contact', 'autre'
    );

    CREATE TYPE type_interaction AS ENUM (
      'mail_envoye', 'mail_recu', 'appel', 'visio', 'rencontre',
      'message', 'autre'
    );

    CREATE TYPE canal_interaction AS ENUM (
      'email', 'telephone', 'visio', 'presentiel', 'message', 'autre'
    );

    CREATE TYPE origine_email AS ENUM ('gmail_manuel', 'gmail_automatise', 'autre');

    CREATE TYPE type_tache AS ENUM (
      'relancer', 'envoyer_document', 'planifier_reunion', 'suivre',
      'decision_a_prendre', 'autre'
    );

    CREATE TYPE statut_tache AS ENUM ('a_faire', 'en_cours', 'fait', 'annule');

    CREATE TYPE type_message AS ENUM (
      'presentation', 'devis', 'relance', 'remerciement', 'suivi',
      'envoi_ressources', 'autre'
    );

    CREATE TYPE phase_projet AS ENUM (
      'ideation', 'cadrage', 'actif', 'pause', 'bilan', 'archive'
    );

    CREATE TYPE niveau_interet AS ENUM ('faible', 'moyen', 'fort', 'partenaire');

    CREATE TYPE statut_lien_contact_projet AS ENUM (
      'prospect', 'actif', 'inactif', 'archive'
    );

    CREATE TYPE statut_relation_organisation_projet AS ENUM (
      'prospect', 'contact_etabli', 'actif', 'inactif', 'archive'
    );

    -- ========================================
    -- 2. FONCTION TRIGGER set_date_maj
    -- ========================================
    CREATE OR REPLACE FUNCTION set_date_maj() RETURNS TRIGGER AS $$
    BEGIN
      NEW.date_maj := now();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- ========================================
    -- 3. USERS (auth email + mdp argon2id)
    --     google_sub / google_*_token = intégrations Gmail/Calendar, pas auth.
    -- ========================================
    CREATE TABLE users (
      id_user              BIGSERIAL PRIMARY KEY,
      email                CITEXT UNIQUE NOT NULL,
      nom_complet          TEXT NOT NULL,
      mot_de_passe_hash    TEXT,
      google_sub           TEXT UNIQUE,
      google_refresh_token TEXT,
      google_access_token  TEXT,
      google_token_expiry  TIMESTAMPTZ,
      role                 role_user NOT NULL DEFAULT 'membre',
      actif                BOOLEAN NOT NULL DEFAULT TRUE,
      derniere_connexion   TIMESTAMPTZ,
      date_creation        TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj             TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TRIGGER trg_users_maj BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 4. PROJETS (référentiel libre, pas de seed)
    -- ========================================
    CREATE TABLE projets (
      id_projet            BIGSERIAL PRIMARY KEY,
      nom_projet           TEXT NOT NULL,
      code_projet          TEXT UNIQUE NOT NULL,
      type_projet          TEXT,
      description_courte   TEXT,
      responsable_interne  BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      co_responsable       BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      phase_projet         phase_projet,
      priorite             priorite,
      date_debut           DATE,
      date_fin             DATE,
      publics_cibles       TEXT,
      lien_dossier         TEXT,
      actif                BOOLEAN NOT NULL DEFAULT TRUE,
      date_creation        TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj             TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TRIGGER trg_projets_maj BEFORE UPDATE ON projets
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 5. ORGANISATIONS
    -- ========================================
    CREATE TABLE organisations (
      id_organisation         BIGSERIAL PRIMARY KEY,
      nom_organisation        TEXT NOT NULL,
      type_organisation       type_organisation,
      site_web                TEXT,
      territoire              TEXT,
      ville                   TEXT,
      pays                    TEXT,
      description             TEXT,
      referent_interne        BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      notes                   TEXT,
      actif                   BOOLEAN NOT NULL DEFAULT TRUE,
      date_creation           TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj                TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_organisations_nom      ON organisations (lower(nom_organisation));
    CREATE INDEX idx_organisations_site_web ON organisations (site_web);
    CREATE INDEX idx_organisations_type     ON organisations (type_organisation);
    CREATE TRIGGER trg_organisations_maj BEFORE UPDATE ON organisations
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 6. CONTACTS (catégorie ajoutée pour multi-domaines)
    -- ========================================
    CREATE TABLE contacts (
      id_contact              BIGSERIAL PRIMARY KEY,
      prenom                  TEXT,
      nom                     TEXT,
      nom_complet             TEXT GENERATED ALWAYS AS (
                                trim(coalesce(prenom, '') || ' ' || coalesce(nom, ''))
                              ) STORED,
      categorie               categorie_contact NOT NULL DEFAULT 'pro',
      email_principal         CITEXT,
      email_secondaire        CITEXT,
      telephone               TEXT,
      fonction                TEXT,
      organisation_principale BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      statut_contact          statut_contact NOT NULL DEFAULT 'a_qualifier',
      niveau_relation         niveau_relation,
      proprietaire_interne    BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      source_initiale         TEXT,
      consentement_mailing    BOOLEAN NOT NULL DEFAULT FALSE,
      date_consentement       TIMESTAMPTZ,
      origine_consentement    TEXT,
      notes_generales         TEXT,
      dernier_contact_date    DATE,
      prochaine_action_date   DATE,
      actif                   BOOLEAN NOT NULL DEFAULT TRUE,
      date_creation           TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj                TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_contacts_email_unique
      ON contacts (email_principal) WHERE email_principal IS NOT NULL;
    CREATE INDEX idx_contacts_nom              ON contacts (lower(nom));
    CREATE INDEX idx_contacts_categorie        ON contacts (categorie);
    CREATE INDEX idx_contacts_statut           ON contacts (statut_contact);
    CREATE INDEX idx_contacts_organisation     ON contacts (organisation_principale);
    CREATE INDEX idx_contacts_proprietaire     ON contacts (proprietaire_interne);
    CREATE INDEX idx_contacts_prochaine_action
      ON contacts (prochaine_action_date) WHERE prochaine_action_date IS NOT NULL;
    CREATE INDEX idx_contacts_dernier_contact  ON contacts (dernier_contact_date);
    CREATE TRIGGER trg_contacts_maj BEFORE UPDATE ON contacts
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 7. EVENEMENTS (salons, meetups, conférences — mono-user, plus de evenements_equipe)
    -- ========================================
    CREATE TABLE evenements (
      id_evenement            BIGSERIAL PRIMARY KEY,
      nom_evenement           TEXT NOT NULL,
      type_evenement          TEXT,
      date_debut              DATE,
      date_fin                DATE,
      lieu                    TEXT,
      ville                   TEXT,
      organisateur            TEXT,
      projet_principal        BIGINT REFERENCES projets(id_projet) ON DELETE SET NULL,
      objectif                TEXT,
      bilan_rapide            TEXT,
      nombre_contacts_generes INTEGER NOT NULL DEFAULT 0,
      date_creation           TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_evenements_date_debut ON evenements (date_debut);
    CREATE INDEX idx_evenements_projet     ON evenements (projet_principal);

    -- ========================================
    -- 8. TEMPLATES_EMAILS
    -- ========================================
    CREATE TABLE templates_emails (
      id_template            BIGSERIAL PRIMARY KEY,
      nom_template           TEXT NOT NULL,
      projet_associe         BIGINT REFERENCES projets(id_projet) ON DELETE SET NULL,
      type_message           type_message NOT NULL,
      objet_email            TEXT NOT NULL,
      corps_template         TEXT NOT NULL,
      lien_dossier           TEXT,
      piece_jointe_reference TEXT,
      signature_type         TEXT,
      actif                  BOOLEAN NOT NULL DEFAULT TRUE,
      notes_usage            TEXT,
      date_creation          TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj               TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_templates_projet ON templates_emails (projet_associe);
    CREATE INDEX idx_templates_type   ON templates_emails (type_message);
    CREATE TRIGGER trg_templates_maj BEFORE UPDATE ON templates_emails
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 9. INTERACTIONS
    -- ========================================
    CREATE TABLE interactions (
      id_interaction          BIGSERIAL PRIMARY KEY,
      date_interaction        TIMESTAMPTZ NOT NULL,
      type_interaction        type_interaction NOT NULL,
      canal                   canal_interaction,
      contact_principal       BIGINT REFERENCES contacts(id_contact)           ON DELETE SET NULL,
      organisation_principale BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      projet_principal        BIGINT REFERENCES projets(id_projet)             ON DELETE SET NULL,
      evenement_associe       BIGINT REFERENCES evenements(id_evenement)       ON DELETE SET NULL,
      titre_interaction       TEXT NOT NULL,
      resume                  TEXT,
      documents_envoyes       TEXT,
      suite_a_donner          TEXT,
      responsable_interne     BIGINT REFERENCES users(id_user)                 ON DELETE SET NULL,
      niveau_priorite         priorite,
      date_echeance_suivi     DATE,
      tache_generee           BOOLEAN NOT NULL DEFAULT FALSE,
      origine_email           origine_email,
      email_message_id        TEXT,
      template_email_utilise  BIGINT REFERENCES templates_emails(id_template)  ON DELETE SET NULL,
      date_creation           TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_interactions_email_message_id
      ON interactions (email_message_id) WHERE email_message_id IS NOT NULL;
    CREATE INDEX idx_interactions_contact      ON interactions (contact_principal);
    CREATE INDEX idx_interactions_organisation ON interactions (organisation_principale);
    CREATE INDEX idx_interactions_projet       ON interactions (projet_principal);
    CREATE INDEX idx_interactions_evenement    ON interactions (evenement_associe);
    CREATE INDEX idx_interactions_date         ON interactions (date_interaction DESC);
    CREATE INDEX idx_interactions_suite
      ON interactions (date_echeance_suivi) WHERE date_echeance_suivi IS NOT NULL;

    -- ========================================
    -- 10. TACHES (anciennement actions)
    --     Fusion relances datées CRM + tâches Notion-like : markdown + sous-tâches.
    -- ========================================
    CREATE TABLE taches (
      id_tache              BIGSERIAL PRIMARY KEY,
      titre_tache           TEXT NOT NULL,
      description           TEXT,
      type_tache            type_tache NOT NULL DEFAULT 'autre',
      statut_tache          statut_tache NOT NULL DEFAULT 'a_faire',
      priorite              priorite,
      parent_tache          BIGINT REFERENCES taches(id_tache)                ON DELETE CASCADE,
      contact_associe       BIGINT REFERENCES contacts(id_contact)            ON DELETE SET NULL,
      organisation_associee BIGINT REFERENCES organisations(id_organisation)  ON DELETE SET NULL,
      projet_associe        BIGINT REFERENCES projets(id_projet)              ON DELETE SET NULL,
      interaction_source    BIGINT REFERENCES interactions(id_interaction)    ON DELETE SET NULL,
      responsable           BIGINT REFERENCES users(id_user)                  ON DELETE SET NULL,
      date_echeance         DATE,
      date_realisation      TIMESTAMPTZ,
      commentaire_cloture   TEXT,
      date_creation         TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_taches_responsable_statut ON taches (responsable, statut_tache);
    CREATE INDEX idx_taches_echeance_ouvertes
      ON taches (date_echeance) WHERE statut_tache IN ('a_faire', 'en_cours');
    CREATE INDEX idx_taches_parent             ON taches (parent_tache);
    CREATE INDEX idx_taches_projet             ON taches (projet_associe);
    CREATE INDEX idx_taches_contact            ON taches (contact_associe);

    -- ========================================
    -- 11. CONTACTS_PROJETS (M:N)
    -- ========================================
    CREATE TABLE contacts_projets (
      id_contact_projet BIGSERIAL PRIMARY KEY,
      contact           BIGINT NOT NULL REFERENCES contacts(id_contact) ON DELETE CASCADE,
      projet            BIGINT NOT NULL REFERENCES projets(id_projet)   ON DELETE CASCADE,
      role_dans_projet  role_contact_projet,
      niveau_interet    niveau_interet,
      statut_lien       statut_lien_contact_projet,
      notes             TEXT,
      date_creation     TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (contact, projet, role_dans_projet)
    );
    CREATE INDEX idx_contacts_projets_projet ON contacts_projets (projet);

    -- ========================================
    -- 12. ORGANISATIONS_PROJETS (M:N)
    -- ========================================
    CREATE TABLE organisations_projets (
      id_organisation_projet BIGSERIAL PRIMARY KEY,
      organisation           BIGINT NOT NULL REFERENCES organisations(id_organisation) ON DELETE CASCADE,
      projet                 BIGINT NOT NULL REFERENCES projets(id_projet)             ON DELETE CASCADE,
      type_relation          type_relation_organisation_projet,
      statut_relation        statut_relation_organisation_projet,
      notes                  TEXT,
      date_creation          TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (organisation, projet, type_relation)
    );
    CREATE INDEX idx_organisations_projets_projet ON organisations_projets (projet);

    -- ========================================
    -- 13. AUDIT_LOG
    -- ========================================
    CREATE TABLE audit_log (
      id_audit     BIGSERIAL PRIMARY KEY,
      date_event   TIMESTAMPTZ NOT NULL DEFAULT now(),
      user_acteur  BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      type_event   TEXT NOT NULL,
      entite_type  TEXT,
      entite_id    BIGINT,
      payload      JSONB,
      ip_source    INET,
      user_agent   TEXT
    );
    CREATE INDEX idx_audit_log_entite ON audit_log (entite_type, entite_id);
    CREATE INDEX idx_audit_log_date   ON audit_log (date_event DESC);
    CREATE INDEX idx_audit_log_user   ON audit_log (user_acteur);
    CREATE INDEX idx_audit_log_type   ON audit_log (type_event);

    -- ========================================
    -- 14. SESSION (connect-pg-simple)
    -- ========================================
    CREATE TABLE "session" (
      "sid"    varchar      NOT NULL COLLATE "default",
      "sess"   json         NOT NULL,
      "expire" timestamp(6) NOT NULL
    );
    ALTER TABLE "session"
      ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
      NOT DEFERRABLE INITIALLY IMMEDIATE;
    CREATE INDEX "IDX_session_expire" ON "session" ("expire");
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS "session"              CASCADE;
    DROP TABLE IF EXISTS audit_log              CASCADE;
    DROP TABLE IF EXISTS organisations_projets  CASCADE;
    DROP TABLE IF EXISTS contacts_projets       CASCADE;
    DROP TABLE IF EXISTS taches                 CASCADE;
    DROP TABLE IF EXISTS interactions           CASCADE;
    DROP TABLE IF EXISTS templates_emails       CASCADE;
    DROP TABLE IF EXISTS evenements             CASCADE;
    DROP TABLE IF EXISTS contacts               CASCADE;
    DROP TABLE IF EXISTS organisations          CASCADE;
    DROP TABLE IF EXISTS projets                CASCADE;
    DROP TABLE IF EXISTS users                  CASCADE;

    DROP FUNCTION IF EXISTS set_date_maj() CASCADE;

    DROP TYPE IF EXISTS statut_relation_organisation_projet;
    DROP TYPE IF EXISTS statut_lien_contact_projet;
    DROP TYPE IF EXISTS niveau_interet;
    DROP TYPE IF EXISTS phase_projet;
    DROP TYPE IF EXISTS type_message;
    DROP TYPE IF EXISTS statut_tache;
    DROP TYPE IF EXISTS type_tache;
    DROP TYPE IF EXISTS origine_email;
    DROP TYPE IF EXISTS canal_interaction;
    DROP TYPE IF EXISTS type_interaction;
    DROP TYPE IF EXISTS type_relation_organisation_projet;
    DROP TYPE IF EXISTS role_contact_projet;
    DROP TYPE IF EXISTS type_organisation;
    DROP TYPE IF EXISTS niveau_relation;
    DROP TYPE IF EXISTS statut_contact;
    DROP TYPE IF EXISTS categorie_contact;
    DROP TYPE IF EXISTS priorite;
    DROP TYPE IF EXISTS role_user;
  `);
}
