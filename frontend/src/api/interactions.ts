import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type {
  CanalInteraction,
  Interaction,
  OrigineEmail,
  PaginatedResult,
  Priorite,
  TypeInteraction,
} from '@/types/api';

export type { CanalInteraction, TypeInteraction };

export interface ListInteractionsParams {
  q?: string;
  typeInteraction?: TypeInteraction;
  canal?: CanalInteraction;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  responsableInterne?: number;
  tacheGeneree?: boolean;
  dateInteractionDu?: string;
  dateInteractionAu?: string;
  page?: number;
  pageSize?: number;
}

export type CreateInteractionInput = {
  dateInteraction: string;
  typeInteraction: TypeInteraction;
  canal?: CanalInteraction;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  titreInteraction: string;
  resume?: string;
  documentsEnvoyes?: string;
  suiteADonner?: string;
  responsableInterne?: number;
  niveauPriorite?: Priorite;
  dateEcheanceSuivi?: string;
  origineEmail?: OrigineEmail;
  emailMessageId?: string;
};

export type UpdateInteractionInput = Partial<CreateInteractionInput> & {
  tacheGeneree?: boolean;
};

export const interactionsApi = {
  list: (params?: ListInteractionsParams) =>
    apiGet<PaginatedResult<Interaction>>('/api/interactions', params),

  getById: (id: number) =>
    apiGet<{ interaction: Interaction }>(`/api/interactions/${id}`),

  create: (input: CreateInteractionInput) =>
    apiPost<{ interaction: Interaction }>('/api/interactions', input),

  update: (id: number, patch: UpdateInteractionInput) =>
    apiPatch<{ interaction: Interaction }>(`/api/interactions/${id}`, patch),

  delete: (id: number) => apiDelete<void>(`/api/interactions/${id}`),
};
