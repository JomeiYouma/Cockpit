import { apiGet, apiPost } from './client';
import type { Interaction, PaginatedResult } from '@/types/api';

// ============================================================
// Inbox (lecture)
// ============================================================

export interface EmailThread {
  idThread: string;
  idUser: number;
  subject: string | null;
  snippet: string | null;
  dateDernier: string | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  labels: string[];
  contactAssocie: number | null;
  dateSync: string;
}

export interface EmailMessage {
  idMessage: string;
  idThread: string;
  idUser: number;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: string | null;
  snippet: string | null;
  lu: boolean;
  labels: string[];
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  contactAssocie: number | null;
  dateSync: string;
}

export interface ListThreadsParams {
  q?: string;
  unreadOnly?: boolean;
  contactAssocie?: number;
  page?: number;
  pageSize?: number;
}

export const gmailInboxApi = {
  sync: (maxMessages?: number) =>
    apiPost<{ synced: number }>('/api/gmail/inbox/sync', { maxMessages }),

  listThreads: (params?: ListThreadsParams) =>
    apiGet<PaginatedResult<EmailThread>>('/api/gmail/inbox/threads', params),

  getThread: (idThread: string) =>
    apiGet<{ thread: EmailThread; messages: EmailMessage[] }>(
      `/api/gmail/inbox/threads/${idThread}`,
    ),

  setThreadRead: (idThread: string, lu: boolean) =>
    apiPost<void>(`/api/gmail/inbox/threads/${idThread}/read`, { lu }),

  getMessage: (idMessage: string) =>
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
