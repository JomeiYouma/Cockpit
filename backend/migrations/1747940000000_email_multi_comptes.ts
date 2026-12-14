import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

/**
 * Multi-account e-mail rework: replaces the single-account Gmail model
 * (tokens on the users table) with an email_accounts table. Recreates
 * email_threads / email_messages with a surrogate key + id_account + category.
 *
 * Note: the previous email_threads/email_messages tables (migration
 * 1747930000000_gmail_inbox) were empty, so recreating them loses nothing.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS email_messages;
    DROP TABLE IF EXISTS email_threads;

    CREATE TYPE email_provider  AS ENUM ('gmail', 'imap');
    CREATE TYPE email_sphere    AS ENUM ('pro', 'perso');
    CREATE TYPE email_categorie AS ENUM ('inbox', 'newsletter', 'spam', 'autre');

    CREATE TABLE email_accounts (
      id_account         BIGSERIAL PRIMARY KEY,
      id_user            BIGINT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
      provider           email_provider NOT NULL,
      email              TEXT NOT NULL,
      display_name       TEXT,
      sphere             email_sphere NOT NULL DEFAULT 'perso',
      actif              BOOLEAN NOT NULL DEFAULT TRUE,
      -- Gmail (OAuth)
      google_sub         TEXT,
      access_token_enc   TEXT,
      refresh_token_enc  TEXT,
      token_expiry       TIMESTAMPTZ,
      -- IMAP (phase 2 — colonnes prêtes)
      imap_host          TEXT,
      imap_port          INTEGER,
      imap_user          TEXT,
      imap_password_enc  TEXT,
      imap_tls           BOOLEAN,
      -- sync
      derniere_sync      TIMESTAMPTZ,
      date_creation      TIMESTAMPTZ NOT NULL DEFAULT now(),
      date_maj           TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (id_user, provider, email)
    );
    CREATE INDEX idx_email_accounts_user ON email_accounts (id_user);

    CREATE TABLE email_threads (
      id_thread        BIGSERIAL PRIMARY KEY,
      id_account       BIGINT NOT NULL REFERENCES email_accounts(id_account) ON DELETE CASCADE,
      external_id      TEXT NOT NULL,
      subject          TEXT,
      snippet          TEXT,
      date_dernier     TIMESTAMPTZ,
      nb_messages      INTEGER NOT NULL DEFAULT 1,
      lu               BOOLEAN NOT NULL DEFAULT FALSE,
      important        BOOLEAN NOT NULL DEFAULT FALSE,
      categorie        email_categorie NOT NULL DEFAULT 'inbox',
      labels           JSONB NOT NULL DEFAULT '[]'::jsonb,
      contact_associe  BIGINT REFERENCES contacts(id_contact) ON DELETE SET NULL,
      date_sync        TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (id_account, external_id)
    );
    CREATE INDEX idx_email_threads_account_date ON email_threads (id_account, date_dernier DESC);
    CREATE INDEX idx_email_threads_categorie    ON email_threads (id_account, categorie);
    CREATE INDEX idx_email_threads_contact      ON email_threads (contact_associe) WHERE contact_associe IS NOT NULL;

    CREATE TABLE email_messages (
      id_message       BIGSERIAL PRIMARY KEY,
      id_thread        BIGINT NOT NULL REFERENCES email_threads(id_thread) ON DELETE CASCADE,
      id_account       BIGINT NOT NULL REFERENCES email_accounts(id_account) ON DELETE CASCADE,
      external_id      TEXT NOT NULL,
      from_email       TEXT,
      from_name        TEXT,
      to_emails        JSONB NOT NULL DEFAULT '[]'::jsonb,
      cc_emails        JSONB NOT NULL DEFAULT '[]'::jsonb,
      subject          TEXT,
      date_message     TIMESTAMPTZ,
      snippet          TEXT,
      lu               BOOLEAN NOT NULL DEFAULT FALSE,
      categorie        email_categorie NOT NULL DEFAULT 'inbox',
      labels           JSONB NOT NULL DEFAULT '[]'::jsonb,
      body_text        TEXT,
      body_html        TEXT,
      has_attachments  BOOLEAN NOT NULL DEFAULT FALSE,
      contact_associe  BIGINT REFERENCES contacts(id_contact) ON DELETE SET NULL,
      date_sync        TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (id_account, external_id)
    );
    CREATE INDEX idx_email_messages_thread  ON email_messages (id_thread, date_message ASC);
    CREATE INDEX idx_email_messages_account ON email_messages (id_account, date_message DESC);
    CREATE INDEX idx_email_messages_contact ON email_messages (contact_associe) WHERE contact_associe IS NOT NULL;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS email_messages;
    DROP TABLE IF EXISTS email_threads;
    DROP TABLE IF EXISTS email_accounts;
    DROP TYPE IF EXISTS email_categorie;
    DROP TYPE IF EXISTS email_sphere;
    DROP TYPE IF EXISTS email_provider;
  `);
}
