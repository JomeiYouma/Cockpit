import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export type EmailProvider = 'gmail' | 'imap';
export type EmailSphere = 'pro' | 'perso';
export type EmailCategorie = 'inbox' | 'newsletter' | 'spam' | 'autre';

export interface EmailAccount {
  idAccount: number;
  idUser: number;
  provider: EmailProvider;
  email: string;
  displayName: string | null;
  sphere: EmailSphere;
  actif: boolean;
  googleSub: string | null;
  tokenExpiry: string | null;
  imapHost: string | null;
  imapPort: number | null;
  imapUser: string | null;
  imapTls: boolean | null;
  derniereSync: string | null;
  dateCreation: string;
  dateMaj: string;
}

export interface CreateImapAccountInput {
  email: string;
  displayName?: string;
  sphere: EmailSphere;
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPassword: string;
  imapTls: boolean;
}

export const emailAccountsApi = {
  list: () => apiGet<{ accounts: EmailAccount[] }>('/api/email-accounts'),

  createImap: (input: CreateImapAccountInput) =>
    apiPost<{ account: EmailAccount }>('/api/email-accounts/imap', input),

  updateSphere: (idAccount: number, sphere: EmailSphere) =>
    apiPatch<{ account: EmailAccount }>(`/api/email-accounts/${idAccount}`, { sphere }),

  remove: (idAccount: number) => apiDelete<void>(`/api/email-accounts/${idAccount}`),
};

/** Préréglages IMAP pour les fournisseurs courants (à vérifier/ajuster). */
export interface ImapPreset {
  label: string;
  host: string;
  port: number;
  tls: boolean;
  note?: string;
}

export const IMAP_PRESETS: Record<string, ImapPreset> = {
  gmail: {
    label: 'Gmail (IMAP)',
    host: 'imap.gmail.com',
    port: 993,
    tls: true,
    note: "Active IMAP dans Gmail et génère un mot de passe d'application (2FA requise).",
  },
  mailo: {
    label: 'Mailo',
    host: 'mail.mailo.com',
    port: 993,
    tls: true,
  },
  netcourrier: {
    label: 'NetCourrier',
    host: 'mail.netcourrier.com',
    port: 993,
    tls: true,
  },
  outlook: {
    label: 'Outlook / Hotmail',
    host: 'outlook.office365.com',
    port: 993,
    tls: true,
  },
  autre: {
    label: 'Autre (manuel)',
    host: '',
    port: 993,
    tls: true,
  },
};

/** URL du flow OAuth pour connecter un nouveau compte Gmail. */
export function gmailConnectUrl(sphere: EmailSphere): string {
  return `/api/integrations/google/connect?sphere=${sphere}`;
}
