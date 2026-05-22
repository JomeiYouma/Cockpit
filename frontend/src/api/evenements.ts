import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { CategorieContact, Evenement, PaginatedResult } from '@/types/api';

export type { Evenement };

export interface EvenementContactLink {
  idEvenementContact: number;
  role: string | null;
  notes: string | null;
  dateCreation: string;
  contact: {
    idContact: number;
    prenom: string | null;
    nom: string | null;
    nomComplet: string;
    emailPrincipal: string | null;
    fonction: string | null;
    categorie: CategorieContact;
    sousCategorie: string | null;
    actif: boolean;
  };
}

export interface AttachEvenementContactInput {
  contact: number;
  role?: string;
  notes?: string;
}

export interface ListEvenementsParams {
  q?: string;
  projetPrincipal?: number;
  ville?: string;
  dateDebutDu?: string;
  dateDebutAu?: string;
  ordre?: 'date_asc' | 'date_desc';
  page?: number;
  pageSize?: number;
}

export type CreateEvenementInput = {
  nomEvenement: string;
  typeEvenement?: string;
  dateDebut?: string;
  dateFin?: string;
  lieu?: string;
  ville?: string;
  organisateur?: string;
  projetPrincipal?: number;
  objectif?: string;
  bilanRapide?: string;
  nombreContactsGeneres?: number;
};

export type UpdateEvenementInput = Partial<CreateEvenementInput>;

export const evenementsApi = {
  list: (params?: ListEvenementsParams) =>
    apiGet<PaginatedResult<Evenement>>('/api/evenements', params),
  getById: (id: number) =>
    apiGet<{ evenement: Evenement }>(`/api/evenements/${id}`),
  create: (input: CreateEvenementInput) =>
    apiPost<{ evenement: Evenement }>('/api/evenements', input),
  update: (id: number, patch: UpdateEvenementInput) =>
    apiPatch<{ evenement: Evenement }>(`/api/evenements/${id}`, patch),
  delete: (id: number) => apiDelete<void>(`/api/evenements/${id}`),

  listContacts: (evenementId: number) =>
    apiGet<{ items: EvenementContactLink[] }>(`/api/evenements/${evenementId}/contacts`),

  attachContact: (evenementId: number, input: AttachEvenementContactInput) =>
    apiPost<{ link: EvenementContactLink }>(
      `/api/evenements/${evenementId}/contacts`,
      input,
    ),

  detachContact: (evenementId: number, linkId: number) =>
    apiDelete<void>(`/api/evenements/${evenementId}/contacts/${linkId}`),
};
