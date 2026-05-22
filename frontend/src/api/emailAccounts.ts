import { apiGet, apiPatch, apiDelete } from './client';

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

export const emailAccountsApi = {
  list: () => apiGet<{ accounts: EmailAccount[] }>('/api/email-accounts'),

  updateSphere: (idAccount: number, sphere: EmailSphere) =>
    apiPatch<{ account: EmailAccount }>(`/api/email-accounts/${idAccount}`, { sphere }),

  remove: (idAccount: number) => apiDelete<void>(`/api/email-accounts/${idAccount}`),
};

/** URL du flow OAuth pour connecter un nouveau compte Gmail. */
export function gmailConnectUrl(sphere: EmailSphere): string {
  return `/api/integrations/google/connect?sphere=${sphere}`;
}
