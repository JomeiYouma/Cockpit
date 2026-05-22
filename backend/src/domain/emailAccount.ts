export type EmailProvider = 'gmail' | 'imap';
export type EmailSphere = 'pro' | 'perso';
export type EmailCategorie = 'inbox' | 'newsletter' | 'spam' | 'autre';

/**
 * Compte mail connecté à Cockpit. Les credentials (tokens OAuth, mot de passe
 * IMAP) ne sont JAMAIS inclus ici — ils restent chiffrés en DB et ne sortent
 * que via les méthodes dédiées du repository.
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

/** Identifiants SMTP : réutilise user/password du compte IMAP. */
export interface SmtpCredentials {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
}
