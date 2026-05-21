import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { Interaction, PaginatedResult } from '@/types/api';

export type TypeInteraction =
  | 'rencontre_evenement'
  | 'mail_envoye'
  | 'mail_recu'
  | 'appel'
  | 'visio'
  | 'reunion_physique'
  | 'envoi_dossier'
  | 'relance'
  | 'devis'
  | 'proposition'
  | 'reponse_aap'
  | 'mise_en_relation'
  | 'atelier'
  | 'conference'
  | 'autre';

export type CanalInteraction =
  | 'email'
  | 'telephone'
  | 'visio'
  | 'presentiel'
  | 'formulaire'
  | 'autre';

export interface ListInteractionsParams {
  q?: string;
  typeInteraction?: TypeInteraction;
  canal?: CanalInteraction;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  responsableInterne?: number;
  actionGeneree?: boolean;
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
  niveauPriorite?: 'basse' | 'moyenne' | 'haute' | 'critique';
  dateEcheanceSuivi?: string;
};

export type UpdateInteractionInput = Partial<CreateInteractionInput> & {
  actionGeneree?: boolean;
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
