import type { Priorite } from './projet';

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

export type OrigineEmail = 'gmail_manuel' | 'gmail_automatise' | 'sendy_newsletter' | 'autre';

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
  actionGeneree: boolean;
  origineEmail: OrigineEmail | null;
  emailMessageId: string | null;
  templateEmailUtilise: number | null;
  customData: Record<string, unknown>;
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
  customData?: Record<string, unknown>;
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
  actionGeneree?: boolean;
  origineEmail?: OrigineEmail | null;
  emailMessageId?: string | null;
  templateEmailUtilise?: number | null;
  customData?: Record<string, unknown>;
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
  actionGeneree?: boolean;
  dateInteractionDu?: string;
  dateInteractionAu?: string;
  page: number;
  pageSize: number;
}
