import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type {
  PaginatedResult,
  Priorite,
  RecurrenceTache,
  StatutTache,
  Tache,
  TypeTache,
} from '@/types/api';

export interface ListTachesParams {
  q?: string;
  statutTache?: StatutTache;
  typeTache?: TypeTache;
  parentTache?: number;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  responsable?: number;
  enRetard?: boolean;
  echeanceDu?: string;
  echeanceAu?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateTacheInput {
  titreTache: string;
  description?: string;
  checklist?: string;
  typeTache?: TypeTache;
  statutTache?: StatutTache;
  priorite?: Priorite;
  parentTache?: number;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  interactionSource?: number;
  responsable?: number;
  dateEcheance?: string;
  recurrence?: RecurrenceTache;
}

export type UpdateTacheInput = Partial<CreateTacheInput> & {
  dateRealisation?: string;
  commentaireCloture?: string;
};

export const tachesApi = {
  list: (params?: ListTachesParams) =>
    apiGet<PaginatedResult<Tache>>('/api/taches', params),
  getById: (id: number) => apiGet<{ tache: Tache }>(`/api/taches/${id}`),
  create: (input: CreateTacheInput) =>
    apiPost<{ tache: Tache }>('/api/taches', input),
  update: (id: number, patch: UpdateTacheInput) =>
    apiPatch<{ tache: Tache }>(`/api/taches/${id}`, patch),
  delete: (id: number) => apiDelete<void>(`/api/taches/${id}`),
};
