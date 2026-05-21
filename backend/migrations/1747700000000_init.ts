import type { MigrationBuilder } from 'node-pg-migrate';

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

    CREATE TYPE statut_contact AS ENUM (
      'nouveau', 'a_qualifier', 'qualifie', 'partenaire_en_discussion',
      'partenaire_actif', 'client_commanditaire', 'financeur', 'presse',
      'chercheur', 'intervenant', 'alumni', 'inactif'
    );

    CREATE TYPE niveau_relation AS ENUM ('froid', 'tiede', 'chaud', 'strategique');

    CREATE TYPE type_organisation AS ENUM (
      'association', 'collectivite', 'etablissement_public', 'universite_ecole',
      'laboratoire', 'entreprise', 'fondation', 'media', 'festival_lieu_culturel',
      'reseau', 'autre'
    );

    CREATE TYPE role_contact_projet AS ENUM (
      'partenaire_potentiel', 'partenaire_actif', 'prescripteur', 'commanditaire',
      'financeur', 'intervenant', 'chercheur', 'participant', 'presse', 'diffuseur'
    );

    CREATE TYPE type_relation_organisation_projet AS ENUM (
      'partenaire', 'financeur', 'lieu_accueil', 'client', 'commanditaire',
      'partenaire_scientifique', 'diffuseur', 'sponsor', 'presse', 'reseau'
    );

    CREATE TYPE type_interaction AS ENUM (
      'rencontre_evenement', 'mail_envoye', 'mail_recu', 'appel', 'visio',
      'reunion_physique', 'envoi_dossier', 'relance', 'devis', 'proposition',
      'reponse_aap', 'mise_en_relation', 'atelier', 'conference', 'autre'
    );

    CREATE TYPE canal_interaction AS ENUM (
      'email', 'telephone', 'visio', 'presentiel', 'formulaire', 'autre'
    );

    CREATE TYPE origine_email AS ENUM (
      'gmail_manuel', 'gmail_automatise', 'sendy_newsletter', 'autre'
    );

    CREATE TYPE type_action AS ENUM (
      'envoyer_documentation', 'relancer', 'proposer_visio', 'envoyer_devis',
      'envoyer_convention', 'transmettre_cr', 'demander_retour',
      'ajouter_newsletter', 'planifier_reunion', 'mise_en_relation', 'autre'
    );

    CREATE TYPE statut_action AS ENUM ('a_faire', 'en_cours', 'fait', 'annule');

    CREATE TYPE statut_subscription AS ENUM (
      'a_synchroniser', 'synchronise', 'desinscrit', 'erreur', 'bloque'
    );

    CREATE TYPE type_message AS ENUM (
      'presentation_projet', 'envoi_dossier', 'remerciement_post_evenement',
      'proposition_visio', 'relance_simple', 'suivi_partenariat',
      'envoi_ressources', 'reponse_institutionnelle'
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
    -- 3. USERS
    -- ========================================
    CREATE TABLE users (
      id_user            BIGSERIAL PRIMARY KEY,
      email              CITEXT UNIQUE NOT NULL,
      nom_complet        TEXT NOT NULL,
      google_sub         TEXT UNIQUE,
      role               role_user NOT NULL DEFAULT 'membre',
      actif              BOOLEAN NOT NULL DEFAULT TRUE,
      derniere_connexion TIMESTAMPTZ,
      date_creation      TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj           TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TRIGGER trg_users_maj BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 4. PROJETS
    -- ========================================
    CREATE TABLE projets (
      id_projet            BIGSERIAL PRIMARY KEY,
      nom_projet           TEXT NOT NULL,
      code_projet          TEXT UNIQUE NOT NULL,
      type_projet          TEXT,
      description_courte   TEXT,
      responsable_interne  BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      co_responsable       BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      phase_projet         TEXT,
      priorite             priorite,
      date_debut           DATE,
      date_fin             DATE,
      publics_cibles       TEXT,
      documents_reference  TEXT,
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
      statut_relation         TEXT,
      referent_interne        BIGINT REFERENCES users(id_user) ON DELETE SET NULL,
      potentiel_collaboration TEXT,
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
    -- 6. CONTACTS
    -- ========================================
    CREATE TABLE contacts (
      id_contact              BIGSERIAL PRIMARY KEY,
      prenom                  TEXT,
      nom                     TEXT,
      nom_complet             TEXT GENERATED ALWAYS AS (
                                trim(coalesce(prenom, '') || ' ' || coalesce(nom, ''))
                              ) STORED,
      email_principal         CITEXT,
      email_secondaire        CITEXT,
      telephone               TEXT,
      fonction                TEXT,
      organisation_principale BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      statut_contact          statut_contact NOT NULL DEFAULT 'nouveau',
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
    CREATE INDEX idx_contacts_statut           ON contacts (statut_contact);
    CREATE INDEX idx_contacts_organisation     ON contacts (organisation_principale);
    CREATE INDEX idx_contacts_proprietaire     ON contacts (proprietaire_interne);
    CREATE INDEX idx_contacts_prochaine_action
      ON contacts (prochaine_action_date) WHERE prochaine_action_date IS NOT NULL;
    CREATE INDEX idx_contacts_dernier_contact  ON contacts (dernier_contact_date);
    CREATE TRIGGER trg_contacts_maj BEFORE UPDATE ON contacts
      FOR EACH ROW EXECUTE FUNCTION set_date_maj();

    -- ========================================
    -- 7. EVENEMENTS + EVENEMENTS_EQUIPE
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
      objectif_atelier21      TEXT,
      documents_a_envoyer     TEXT,
      bilan_rapide            TEXT,
      nombre_contacts_generes INTEGER NOT NULL DEFAULT 0,
      date_creation           TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_evenements_date_debut ON evenements (date_debut);
    CREATE INDEX idx_evenements_projet     ON evenements (projet_principal);

    CREATE TABLE evenements_equipe (
      id_evenement_equipe BIGSERIAL PRIMARY KEY,
      evenement           BIGINT NOT NULL REFERENCES evenements(id_evenement) ON DELETE CASCADE,
      user_interne        BIGINT NOT NULL REFERENCES users(id_user)           ON DELETE CASCADE,
      UNIQUE (evenement, user_interne)
    );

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
      action_generee          BOOLEAN NOT NULL DEFAULT FALSE,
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
    -- 10. ACTIONS
    -- ========================================
    CREATE TABLE actions (
      id_action             BIGSERIAL PRIMARY KEY,
      titre_action          TEXT NOT NULL,
      description_action    TEXT,
      type_action           type_action NOT NULL,
      statut_action         statut_action NOT NULL DEFAULT 'a_faire',
      priorite              priorite,
      contact_associe       BIGINT REFERENCES contacts(id_contact)           ON DELETE SET NULL,
      organisation_associee BIGINT REFERENCES organisations(id_organisation) ON DELETE SET NULL,
      projet_associe        BIGINT REFERENCES projets(id_projet)             ON DELETE SET NULL,
      interaction_source    BIGINT REFERENCES interactions(id_interaction)   ON DELETE SET NULL,
      responsable           BIGINT REFERENCES users(id_user)                 ON DELETE SET NULL,
      date_echeance         DATE,
      date_realisation      TIMESTAMPTZ,
      commentaire_cloture   TEXT,
      date_creation         TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_actions_responsable_statut ON actions (responsable, statut_action);
    CREATE INDEX idx_actions_echeance_ouvertes
      ON actions (date_echeance) WHERE statut_action IN ('a_faire', 'en_cours');
    CREATE INDEX idx_actions_projet  ON actions (projet_associe);
    CREATE INDEX idx_actions_contact ON actions (contact_associe);

    -- ========================================
    -- 11. CONTACTS_PROJETS (M:N)
    -- ========================================
    CREATE TABLE contacts_projets (
      id_contact_projet BIGSERIAL PRIMARY KEY,
      contact           BIGINT NOT NULL REFERENCES contacts(id_contact) ON DELETE CASCADE,
      projet            BIGINT NOT NULL REFERENCES projets(id_projet)   ON DELETE CASCADE,
      role_dans_projet  role_contact_projet,
      niveau_interet    TEXT,
      statut_lien       TEXT,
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
      statut_relation        TEXT,
      notes                  TEXT,
      date_creation          TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (organisation, projet, type_relation)
    );
    CREATE INDEX idx_organisations_projets_projet ON organisations_projets (projet);

    -- ========================================
    -- 13. MAILING_SEGMENTS + CONTACTS_MAILING (Sendy)
    -- ========================================
    CREATE TABLE mailing_segments (
      id_segment      BIGSERIAL PRIMARY KEY,
      nom_segment     TEXT NOT NULL,
      type_segment    TEXT,
      projet_associe  BIGINT REFERENCES projets(id_projet) ON DELETE SET NULL,
      sendy_list_id   TEXT UNIQUE NOT NULL,
      description     TEXT,
      actif           BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE contacts_mailing (
      id_contact_mailing  BIGSERIAL PRIMARY KEY,
      contact             BIGINT NOT NULL REFERENCES contacts(id_contact)         ON DELETE CASCADE,
      segment             BIGINT NOT NULL REFERENCES mailing_segments(id_segment) ON DELETE CASCADE,
      email_utilise       CITEXT NOT NULL,
      statut_subscription statut_subscription NOT NULL DEFAULT 'a_synchroniser',
      date_sync           TIMESTAMPTZ,
      source_sync         TEXT,
      notes               TEXT,
      UNIQUE (contact, segment)
    );
    CREATE INDEX idx_contacts_mailing_statut ON contacts_mailing (statut_subscription);

    -- ========================================
    -- 14. AUDIT_LOG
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
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS audit_log              CASCADE;
    DROP TABLE IF EXISTS contacts_mailing       CASCADE;
    DROP TABLE IF EXISTS mailing_segments       CASCADE;
    DROP TABLE IF EXISTS organisations_projets  CASCADE;
    DROP TABLE IF EXISTS contacts_projets       CASCADE;
    DROP TABLE IF EXISTS actions                CASCADE;
    DROP TABLE IF EXISTS interactions           CASCADE;
    DROP TABLE IF EXISTS templates_emails       CASCADE;
    DROP TABLE IF EXISTS evenements_equipe      CASCADE;
    DROP TABLE IF EXISTS evenements             CASCADE;
    DROP TABLE IF EXISTS contacts               CASCADE;
    DROP TABLE IF EXISTS organisations          CASCADE;
    DROP TABLE IF EXISTS projets                CASCADE;
    DROP TABLE IF EXISTS users                  CASCADE;

    DROP FUNCTION IF EXISTS set_date_maj() CASCADE;

    DROP TYPE IF EXISTS type_message;
    DROP TYPE IF EXISTS statut_subscription;
    DROP TYPE IF EXISTS statut_action;
    DROP TYPE IF EXISTS type_action;
    DROP TYPE IF EXISTS origine_email;
    DROP TYPE IF EXISTS canal_interaction;
    DROP TYPE IF EXISTS type_interaction;
    DROP TYPE IF EXISTS type_relation_organisation_projet;
    DROP TYPE IF EXISTS role_contact_projet;
    DROP TYPE IF EXISTS type_organisation;
    DROP TYPE IF EXISTS niveau_relation;
    DROP TYPE IF EXISTS statut_contact;
    DROP TYPE IF EXISTS priorite;
    DROP TYPE IF EXISTS role_user;
  `);
}
