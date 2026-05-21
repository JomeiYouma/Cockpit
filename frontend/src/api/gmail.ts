import { apiPost } from './client';
import type { Interaction } from '@/types/api';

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
