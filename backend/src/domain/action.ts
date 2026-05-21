import type { Priorite } from './projet';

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

export type StatutAction = 'a_faire' | 'en_cours' | 'fait' | 'annule';

export interface Action {
  idAction: number;
  titreAction: string;
  descriptionAction: string | null;
  typeAction: TypeAction;
  statutAction: StatutAction;
  priorite: Priorite | null;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  interactionSource: number | null;
  responsable: number | null;
  dateEcheance: string | null;
  dateRealisation: Date | null;
  commentaireCloture: string | null;
  customData: Record<string, unknown>;
  dateCreation: Date;
}

export interface CreateActionInput {
  titreAction: string;
  descriptionAction?: string;
  typeAction: TypeAction;
  statutAction?: StatutAction;
  priorite?: Priorite;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  interactionSource?: number;
  responsable?: number;
  dateEcheance?: string;
  dateRealisation?: string;
  commentaireCloture?: string;
  customData?: Record<string, unknown>;
}

export interface UpdateActionInput {
  titreAction?: string;
  descriptionAction?: string | null;
  typeAction?: TypeAction;
  statutAction?: StatutAction;
  priorite?: Priorite | null;
  contactAssocie?: number | null;
  organisationAssociee?: number | null;
  projetAssocie?: number | null;
  interactionSource?: number | null;
  responsable?: number | null;
  dateEcheance?: string | null;
  dateRealisation?: string | null;
  commentaireCloture?: string | null;
  customData?: Record<string, unknown>;
}

export interface ListActionsFilters {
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
  page: number;
  pageSize: number;
}
