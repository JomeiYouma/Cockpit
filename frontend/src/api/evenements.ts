import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { PaginatedResult } from '@/types/api';

export interface Evenement {
  idEvenement: number;
  nomEvenement: string;
  typeEvenement: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  lieu: string | null;
  ville: string | null;
  organisateur: string | null;
  projetPrincipal: number | null;
  objectifAtelier21: string | null;
  documentsAEnvoyer: string | null;
  bilanRapide: string | null;
  nombreContactsGeneres: number;
  dateCreation: string;
}

export interface EvenementEquipeLink {
  idEvenementEquipe: number;
  userInterne: number;
  user: {
    idUser: number;
    email: string;
    nomComplet: string;
    role: string;
    actif: boolean;
  };
}

export interface ListEvenementsParams {
  q?: string;
  projetPrincipal?: number;
  ville?: string;
  dateDebutDu?: string;
  dateDebutAu?: string;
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
  objectifAtelier21?: string;
  documentsAEnvoyer?: string;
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

  listEquipe: (evenementId: number) =>
    apiGet<{ items: EvenementEquipeLink[] }>(`/api/evenements/${evenementId}/equipe`),
  attachEquipe: (evenementId: number, userInterne: number) =>
    apiPost<{ link: { idEvenementEquipe: number } }>(
      `/api/evenements/${evenementId}/equipe`,
      { userInterne },
    ),
  detachEquipe: (evenementId: number, linkId: number) =>
    apiDelete<void>(`/api/evenements/${evenementId}/equipe/${linkId}`),
};
