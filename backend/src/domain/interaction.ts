import type { Priorite } from './projet';

export type TypeInteraction =
  | 'mail_envoye'
  | 'mail_recu'
  | 'appel'
  | 'visio'
  | 'rencontre'
  | 'message'
  | 'autre';

export type CanalInteraction =
  | 'email'
  | 'telephone'
  | 'visio'
  | 'presentiel'
  | 'message'
  | 'autre';

export type OrigineEmail = 'gmail_manuel' | 'gmail_automatise' | 'autre';

export interface Interaction {
  idInteraction: number;
  dateInteraction: Date;
  typeInteraction: TypeInteraction;
  canal: CanalInteraction | null;
  contactPrincipal: number | null;
  organisationPrincipale: number | null;
  projetPrincipal: number | null;
  evenementAssocie: number | null;
  titreInteraction: string;
  resume: string | null;
  documentsEnvoyes: string | null;
  suiteADonner: string | null;
  responsableInterne: number | null;
  niveauPriorite: Priorite | null;
  dateEcheanceSuivi: string | null;
  tacheGeneree: boolean;
  origineEmail: OrigineEmail | null;
  emailMessageId: string | null;
  templateEmailUtilise: number | null;
  dateCreation: Date;
}

export interface CreateInteractionInput {
  dateInteraction: string;
  typeInteraction: TypeInteraction;
  canal?: CanalInteraction;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  evenementAssocie?: number;
  titreInteraction: string;
  resume?: string;
  documentsEnvoyes?: string;
  suiteADonner?: string;
  responsableInterne?: number;
  niveauPriorite?: Priorite;
  dateEcheanceSuivi?: string;
  origineEmail?: OrigineEmail;
  emailMessageId?: string;
  templateEmailUtilise?: number;
}

export interface UpdateInteractionInput {
  dateInteraction?: string;
  typeInteraction?: TypeInteraction;
  canal?: CanalInteraction | null;
  contactPrincipal?: number | null;
  organisationPrincipale?: number | null;
  projetPrincipal?: number | null;
  evenementAssocie?: number | null;
  titreInteraction?: string;
  resume?: string | null;
  documentsEnvoyes?: string | null;
  suiteADonner?: string | null;
  responsableInterne?: number | null;
  niveauPriorite?: Priorite | null;
  dateEcheanceSuivi?: string | null;
  tacheGeneree?: boolean;
  origineEmail?: OrigineEmail | null;
  emailMessageId?: string | null;
  templateEmailUtilise?: number | null;
}

export interface ListInteractionsFilters {
  q?: string;
  typeInteraction?: TypeInteraction;
  canal?: CanalInteraction;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  evenementAssocie?: number;
  responsableInterne?: number;
  origineEmail?: OrigineEmail;
  tacheGeneree?: boolean;
  dateInteractionDu?: string;
  dateInteractionAu?: string;
  page: number;
  pageSize: number;
}
