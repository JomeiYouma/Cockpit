import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
import { encrypt, decrypt } from '../lib/crypto';
import type {
  EmailAccount,
  EmailSphere,
  GmailTokens,
  CreateGmailAccountInput,
  CreateImapAccountInput,
  ImapCredentials,
  SmtpCredentials,
} from '../domain/emailAccount';

/** Colonnes publiques — jamais les colonnes *_enc. */
const COLS = `
  id_account, id_user, provider, email, display_name, sphere, actif,
  google_sub, token_expiry, imap_host, imap_port, imap_user, imap_tls,
  smtp_host, smtp_port, smtp_secure,
  derniere_sync, date_creation, date_maj
`;

export const emailAccountRepository = {
  async listByUser(userId: number): Promise<EmailAccount[]> {
    return query<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts
        WHERE id_user = $1
        ORDER BY date_creation ASC`,
      [userId],
    );
  },

  async findById(idAccount: number): Promise<EmailAccount | null> {
    return queryOne<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts WHERE id_account = $1`,
      [idAccount],
    );
  },

  /** Vérifie la propriété : renvoie le compte seulement s'il appartient au user. */
  async findOwned(idAccount: number, userId: number): Promise<EmailAccount | null> {
    return queryOne<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts WHERE id_account = $1 AND id_user = $2`,
      [idAccount, userId],
    );
  },

  async findGmailByGoogleSub(
    userId: number,
    googleSub: string,
  ): Promise<EmailAccount | null> {
    return queryOne<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts
        WHERE id_user = $1 AND provider = 'gmail' AND google_sub = $2`,
      [userId, googleSub],
    );
  },

  /** Premier compte Gmail actif du user — utilisé par défaut (Calendar, envoi). */
  async findPrimaryGmail(userId: number): Promise<EmailAccount | null> {
    return queryOne<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts
        WHERE id_user = $1 AND provider = 'gmail' AND actif = TRUE
        ORDER BY date_creation ASC
        LIMIT 1`,
      [userId],
    );
  },

  /** Tous les comptes Gmail actifs du user. Utilisé par les jobs de sync. */
  async listGmailByUser(userId: number): Promise<EmailAccount[]> {
    return query<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts
        WHERE id_user = $1 AND provider = 'gmail' AND actif = TRUE
        ORDER BY date_creation ASC`,
      [userId],
    );
  },

  /** Tous les comptes Gmail actifs, tous users confondus — pour le cron. */
  async listAllGmail(): Promise<EmailAccount[]> {
    return query<EmailAccount>(
      `SELECT ${COLS} FROM email_accounts
        WHERE provider = 'gmail' AND actif = TRUE
        ORDER BY id_user, date_creation ASC`,
    );
  },

  /**
   * Crée un compte Gmail OU met à jour ses tokens si le même google_sub est
   * déjà connecté pour ce user (reconnexion).
   */
  async upsertGmailAccount(input: CreateGmailAccountInput): Promise<EmailAccount> {
    try {
      const row = await queryOne<EmailAccount>(
        `INSERT INTO email_accounts
           (id_user, provider, email, display_name, sphere, google_sub,
            access_token_enc, refresh_token_enc, token_expiry)
         VALUES ($1, 'gmail', $2, $3, $4::email_sphere, $5, $6, $7, $8)
         ON CONFLICT (id_user, provider, email) DO UPDATE SET
           display_name      = EXCLUDED.display_name,
           google_sub        = EXCLUDED.google_sub,
           access_token_enc  = EXCLUDED.access_token_enc,
           refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, email_accounts.refresh_token_enc),
           token_expiry      = EXCLUDED.token_expiry,
           actif             = TRUE,
           date_maj          = now()
         RETURNING ${COLS}`,
        [
          input.idUser,
          input.email,
          input.displayName,
          input.sphere,
          input.googleSub,
          input.accessToken ? encrypt(input.accessToken) : null,
          input.refreshToken ? encrypt(input.refreshToken) : null,
          input.expiry ?? null,
        ],
      );
      if (!row) throw new InternalError('UPSERT email_account a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  /** Crée un compte IMAP (mot de passe chiffré). */
  async createImapAccount(input: CreateImapAccountInput): Promise<EmailAccount> {
    try {
      const row = await queryOne<EmailAccount>(
        `INSERT INTO email_accounts
           (id_user, provider, email, display_name, sphere,
            imap_host, imap_port, imap_user, imap_password_enc, imap_tls,
            smtp_host, smtp_port, smtp_secure)
         VALUES ($1, 'imap', $2, $3, $4::email_sphere, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING ${COLS}`,
        [
          input.idUser,
          input.email,
          input.displayName,
          input.sphere,
          input.imapHost,
          input.imapPort,
          input.imapUser,
          encrypt(input.imapPassword),
          input.imapTls,
          input.smtpHost ?? null,
          input.smtpPort ?? null,
          input.smtpSecure ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT compte IMAP a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  /** Identifiants SMTP d'un compte IMAP (réutilise user/password IMAP). */
  async getSmtpCredentials(idAccount: number): Promise<SmtpCredentials | null> {
    const row = await queryOne<{
      smtpHost: string | null;
      smtpPort: number | null;
      smtpSecure: boolean | null;
      imapUser: string | null;
      imapPasswordEnc: string | null;
    }>(
      `SELECT smtp_host, smtp_port, smtp_secure, imap_user, imap_password_enc
         FROM email_accounts WHERE id_account = $1`,
      [idAccount],
    );
    if (!row || !row.smtpHost || !row.smtpPort || !row.imapUser || !row.imapPasswordEnc) {
      return null;
    }
    return {
      host: row.smtpHost,
      port: row.smtpPort,
      secure: row.smtpSecure ?? true,
      user: row.imapUser,
      password: decrypt(row.imapPasswordEnc),
    };
  },

  /** Renvoie les identifiants IMAP déchiffrés d'un compte. */
  async getImapCredentials(idAccount: number): Promise<ImapCredentials | null> {
    const row = await queryOne<{
      imapHost: string | null;
      imapPort: number | null;
      imapUser: string | null;
      imapPasswordEnc: string | null;
      imapTls: boolean | null;
    }>(
      `SELECT imap_host, imap_port, imap_user, imap_password_enc, imap_tls
         FROM email_accounts WHERE id_account = $1`,
      [idAccount],
    );
    if (!row || !row.imapHost || !row.imapPort || !row.imapUser || !row.imapPasswordEnc) {
      return null;
    }
    return {
      host: row.imapHost,
      port: row.imapPort,
      user: row.imapUser,
      password: decrypt(row.imapPasswordEnc),
      tls: row.imapTls ?? true,
    };
  },

  /** Renvoie les tokens Gmail déchiffrés d'un compte. */
  async getGmailTokens(idAccount: number): Promise<GmailTokens> {
    const row = await queryOne<{
      accessTokenEnc: string | null;
      refreshTokenEnc: string | null;
      tokenExpiry: Date | null;
    }>(
      `SELECT access_token_enc, refresh_token_enc, token_expiry
         FROM email_accounts WHERE id_account = $1`,
      [idAccount],
    );
    return {
      accessToken: row?.accessTokenEnc ? decrypt(row.accessTokenEnc) : null,
      refreshToken: row?.refreshTokenEnc ? decrypt(row.refreshTokenEnc) : null,
      expiry: row?.tokenExpiry ?? null,
    };
  },

  /** Met à jour les tokens après un refresh OAuth. */
  async updateGmailTokens(
    idAccount: number,
    tokens: { accessToken?: string; refreshToken?: string; expiry?: Date },
  ): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    if (tokens.accessToken !== undefined) {
      sets.push(`access_token_enc = $${i++}`);
      params.push(encrypt(tokens.accessToken));
    }
    if (tokens.refreshToken !== undefined) {
      sets.push(`refresh_token_enc = $${i++}`);
      params.push(encrypt(tokens.refreshToken));
    }
    if (tokens.expiry !== undefined) {
      sets.push(`token_expiry = $${i++}`);
      params.push(tokens.expiry);
    }
    if (sets.length === 0) return;
    sets.push('date_maj = now()');
    params.push(idAccount);
    await queryOne(
      `UPDATE email_accounts SET ${sets.join(', ')} WHERE id_account = $${i}`,
      params,
    );
  },

  async updateSphere(idAccount: number, sphere: EmailSphere): Promise<EmailAccount | null> {
    return queryOne<EmailAccount>(
      `UPDATE email_accounts SET sphere = $2::email_sphere, date_maj = now()
        WHERE id_account = $1
        RETURNING ${COLS}`,
      [idAccount, sphere],
    );
  },

  async touchSync(idAccount: number): Promise<void> {
    await queryOne(
      `UPDATE email_accounts SET derniere_sync = now(), date_maj = now()
        WHERE id_account = $1`,
      [idAccount],
    );
  },

  async delete(idAccount: number): Promise<boolean> {
    const row = await queryOne<{ id_account: number }>(
      `DELETE FROM email_accounts WHERE id_account = $1 RETURNING id_account`,
      [idAccount],
    );
    return row !== null;
  },
};
