export type EmailProvider = 'gmail' | 'imap';
export type EmailSphere = 'pro' | 'perso';
export type EmailCategorie = 'inbox' | 'newsletter' | 'spam' | 'autre';

/**
 * E-mail account connected to Cockpit. Credentials (OAuth tokens, IMAP
 * password) are NEVER included here: they stay encrypted in the DB and only
 * come out through the dedicated repository methods.
 */
export interface EmailAccount {
  idAccount: number;
  idUser: number;
  provider: EmailProvider;
  email: string;
  displayName: string | null;
  sphere: EmailSphere;
  actif: boolean;
  googleSub: string | null;
  tokenExpiry: Date | null;
  imapHost: string | null;
  imapPort: number | null;
  imapUser: string | null;
  imapTls: boolean | null;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean | null;
  derniereSync: Date | null;
  dateCreation: Date;
  dateMaj: Date;
}

export interface GmailTokens {
  accessToken: string | null;
  refreshToken: string | null;
  expiry: Date | null;
}

export interface CreateGmailAccountInput {
  idUser: number;
  email: string;
  displayName: string | null;
  googleSub: string;
  sphere: EmailSphere;
  accessToken?: string;
  refreshToken?: string;
  expiry?: Date;
}

export interface CreateImapAccountInput {
  idUser: number;
  email: string;
  displayName: string | null;
  sphere: EmailSphere;
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPassword: string;
  imapTls: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
}

export interface ImapCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
  tls: boolean;
}

/** SMTP credentials: reuses the IMAP account's user/password. */
export interface SmtpCredentials {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
}
