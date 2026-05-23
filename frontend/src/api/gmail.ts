import { apiGet, apiPost, apiDelete } from './client';
import type { Interaction, PaginatedResult } from '@/types/api';
import type { EmailCategorie, EmailSphere } from './emailAccounts';

// ============================================================
// Inbox (lecture multi-comptes)
// ============================================================

export interface EmailThread {
  idThread: number;
  idAccount: number;
  externalId: string;
  subject: string | null;
  snippet: string | null;
  dateDernier: string | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  categorie: EmailCategorie;
  labels: string[];
  contactAssocie: number | null;
  dateSync: string;
  accountEmail: string;
  accountSphere: EmailSphere;
}

export interface EmailMessage {
  idMessage: number;
  idThread: number;
  idAccount: number;
  externalId: string;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: string | null;
  snippet: string | null;
  lu: boolean;
  categorie: EmailCategorie;
  labels: string[];
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  contactAssocie: number | null;
  dateSync: string;
}

export interface ListThreadsParams {
  idAccount?: number;
  sphere?: EmailSphere;
  categorie?: EmailCategorie;
  q?: string;
  unreadOnly?: boolean;
  contactAssocie?: number;
  page?: number;
  pageSize?: number;
}

export const gmailInboxApi = {
  sync: (idAccount?: number, maxMessages?: number) =>
    apiPost<{ synced: number }>('/api/gmail/inbox/sync', { idAccount, maxMessages }),

  syncInitial: (idAccount: number, maxMessages?: number) =>
    apiPost<{ started: boolean; maxMessages: number }>(
      '/api/gmail/inbox/sync-initial',
      { idAccount, maxMessages },
    ),

  listThreads: (params?: ListThreadsParams) =>
    apiGet<PaginatedResult<EmailThread>>('/api/gmail/inbox/threads', params),

  unreadCounts: (params?: { idAccount?: number; sphere?: EmailSphere }) =>
    apiGet<{ counts: Record<string, number> }>('/api/gmail/inbox/unread-counts', params),

  getThread: (idThread: number) =>
    apiGet<{ thread: EmailThread; messages: EmailMessage[] }>(
      `/api/gmail/inbox/threads/${idThread}`,
    ),

  setThreadRead: (idThread: number, lu: boolean) =>
    apiPost<void>(`/api/gmail/inbox/threads/${idThread}/read`, { lu }),

  deleteThread: (idThread: number) =>
    apiDelete<void>(`/api/gmail/inbox/threads/${idThread}`),

  getMessage: (idMessage: number) =>
    apiGet<{ message: EmailMessage }>(`/api/gmail/inbox/messages/${idMessage}`),
};

// ============================================================
// Envoi (existant)
// ============================================================

export interface SendEmailInput {
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  bodyType?: 'text' | 'html';
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  templateEmailUtilise?: number;
}

export interface SendFromTemplateInput {
  contactId: number;
  projetId?: number;
  evenementId?: number;
  to?: string;
  cc?: string[];
  bcc?: string[];
  lienDossier?: string;
  signature?: string;
  overrides?: Record<string, string>;
  bodyType?: 'text' | 'html';
}

export interface GmailResult {
  messageId: string | null;
  threadId: string | null;
  interaction: Interaction;
}

export interface GmailFromTemplateResult extends GmailResult {
  rendered: { objet: string; corps: string };
}

export const gmailApi = {
  send: (input: SendEmailInput) => apiPost<GmailResult>('/api/gmail/send', input),
  draft: (input: SendEmailInput) => apiPost<GmailResult>('/api/gmail/draft', input),
  sendFromTemplate: (id: number, input: SendFromTemplateInput) =>
    apiPost<GmailFromTemplateResult>(`/api/templates/${id}/send`, input),
  draftFromTemplate: (id: number, input: SendFromTemplateInput) =>
    apiPost<GmailFromTemplateResult>(`/api/templates/${id}/draft`, input),
};
