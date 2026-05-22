import type { Priorite } from './projet';

export type TypeTache =
  | 'relancer'
  | 'envoyer_document'
  | 'planifier_reunion'
  | 'suivre'
  | 'decision_a_prendre'
  | 'autre';

export type StatutTache = 'a_faire' | 'en_cours' | 'fait' | 'annule';

export type RecurrenceTache = 'quotidienne' | 'hebdomadaire' | 'mensuelle';

export interface Tache {
  idTache: number;
  titreTache: string;
  description: string | null;
  checklist: string | null;
  typeTache: TypeTache;
  statutTache: StatutTache;
  priorite: Priorite | null;
  parentTache: number | null;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  interactionSource: number | null;
  responsable: number | null;
  dateEcheance: string | null;
  dateRealisation: Date | null;
  commentaireCloture: string | null;
  recurrence: RecurrenceTache | null;
  dateCreation: Date;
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
  dateRealisation?: string;
  commentaireCloture?: string;
  recurrence?: RecurrenceTache;
}

export interface UpdateTacheInput {
  titreTache?: string;
  description?: string | null;
  checklist?: string | null;
  typeTache?: TypeTache;
  statutTache?: StatutTache;
  priorite?: Priorite | null;
  parentTache?: number | null;
  contactAssocie?: number | null;
  organisationAssociee?: number | null;
  projetAssocie?: number | null;
  interactionSource?: number | null;
  responsable?: number | null;
  dateEcheance?: string | null;
  dateRealisation?: string | null;
  commentaireCloture?: string | null;
  recurrence?: RecurrenceTache | null;
}

export interface ListTachesFilters {
  q?: string;
  statutTache?: StatutTache;
  typeTache?: TypeTache;
  parentTache?: number | null;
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
