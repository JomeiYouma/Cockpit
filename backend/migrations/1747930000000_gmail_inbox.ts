import type { MigrationBuilder } from 'node-pg-migrate';

export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    CREATE TABLE email_threads (
      id_thread        TEXT PRIMARY KEY,
      id_user          BIGINT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
      subject          TEXT,
      snippet          TEXT,
      date_dernier     TIMESTAMPTZ,
      nb_messages      INTEGER NOT NULL DEFAULT 1,
      lu               BOOLEAN NOT NULL DEFAULT FALSE,
      important        BOOLEAN NOT NULL DEFAULT FALSE,
      labels           JSONB NOT NULL DEFAULT '[]'::jsonb,
      contact_associe  BIGINT REFERENCES contacts(id_contact) ON DELETE SET NULL,
      date_sync        TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_email_threads_user_date ON email_threads (id_user, date_dernier DESC);
    CREATE INDEX idx_email_threads_user_lu   ON email_threads (id_user, lu) WHERE lu = FALSE;
    CREATE INDEX idx_email_threads_contact   ON email_threads (contact_associe) WHERE contact_associe IS NOT NULL;

    CREATE TABLE email_messages (
      id_message       TEXT PRIMARY KEY,
      id_thread        TEXT NOT NULL REFERENCES email_threads(id_thread) ON DELETE CASCADE,
      id_user          BIGINT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
      from_email       TEXT,
      from_name        TEXT,
      to_emails        JSONB NOT NULL DEFAULT '[]'::jsonb,
      cc_emails        JSONB NOT NULL DEFAULT '[]'::jsonb,
      subject          TEXT,
      date_message     TIMESTAMPTZ,
      snippet          TEXT,
      lu               BOOLEAN NOT NULL DEFAULT FALSE,
      labels           JSONB NOT NULL DEFAULT '[]'::jsonb,
      body_text        TEXT,
      body_html        TEXT,
      has_attachments  BOOLEAN NOT NULL DEFAULT FALSE,
      contact_associe  BIGINT REFERENCES contacts(id_contact) ON DELETE SET NULL,
      date_sync        TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_email_messages_thread ON email_messages (id_thread, date_message ASC);
    CREATE INDEX idx_email_messages_user   ON email_messages (id_user, date_message DESC);
    CREATE INDEX idx_email_messages_contact ON email_messages (contact_associe) WHERE contact_associe IS NOT NULL;
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.sql(`
    DROP TABLE IF EXISTS email_messages;
    DROP TABLE IF EXISTS email_threads;
  `);
}
