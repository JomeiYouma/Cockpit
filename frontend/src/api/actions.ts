import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { Action, PaginatedResult, StatutAction } from '@/types/api';

export type TypeAction =
  | 'envoyer_documentation'
  | 'relancer'
  | 'proposer_visio'
  | 'envoyer_devis'
  | 'envoyer_convention'
  | 'transmettre_cr'
  | 'demander_retour'
  | 'ajouter_newsletter'
  | 'planifier_reunion'
  | 'mise_en_relation'
  | 'autre';

export interface ListActionsParams {
  q?: string;
  statutAction?: StatutAction;
  typeAction?: TypeAction;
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

export type CreateActionInput = {
  titreAction: string;
  descriptionAction?: string;
  typeAction: TypeAction;
  statutAction?: StatutAction;
  priorite?: 'basse' | 'moyenne' | 'haute' | 'critique';
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  interactionSource?: number;
  responsable?: number;
  dateEcheance?: string;
};

export type UpdateActionInput = Partial<CreateActionInput> & {
  dateRealisation?: string;
  commentaireCloture?: string;
};

export const actionsApi = {
  list: (params?: ListActionsParams) =>
    apiGet<PaginatedResult<Action>>('/api/actions', params),

  getById: (id: number) => apiGet<{ action: Action }>(`/api/actions/${id}`),

  create: (input: CreateActionInput) =>
    apiPost<{ action: Action }>('/api/actions', input),

  update: (id: number, patch: UpdateActionInput) =>
    apiPatch<{ action: Action }>(`/api/actions/${id}`, patch),

  delete: (id: number) => apiDelete<void>(`/api/actions/${id}`),
};
