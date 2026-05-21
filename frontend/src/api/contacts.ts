import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { Contact, PaginatedResult, StatutContact } from '@/types/api';

export interface ListContactsParams {
  q?: string;
  statutContact?: StatutContact;
  organisationPrincipale?: number;
  proprietaireInterne?: number;
  consentementMailing?: boolean;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export type CreateContactInput = Partial<{
  prenom: string;
  nom: string;
  emailPrincipal: string;
  emailSecondaire: string;
  telephone: string;
  fonction: string;
  organisationPrincipale: number;
  statutContact: StatutContact;
  niveauRelation: string;
  proprietaireInterne: number;
  sourceInitiale: string;
  consentementMailing: boolean;
  dateConsentement: string;
  origineConsentement: string;
  notesGenerales: string;
  dernierContactDate: string;
  prochaineActionDate: string;
  customData: Record<string, unknown>;
}>;

export type UpdateContactInput = CreateContactInput & { actif?: boolean };

export const contactsApi = {
  list: (params?: ListContactsParams) =>
    apiGet<PaginatedResult<Contact>>('/api/contacts', params),

  getById: (id: number) =>
    apiGet<{ contact: Contact }>(`/api/contacts/${id}`),

  create: (input: CreateContactInput, force = false) =>
    apiPost<{ contact: Contact }>('/api/contacts', input, { force }),

  update: (id: number, patch: UpdateContactInput) =>
    apiPatch<{ contact: Contact }>(`/api/contacts/${id}`, patch),

  deactivate: (id: number) =>
    apiDelete<{ contact: Contact }>(`/api/contacts/${id}`),
};
