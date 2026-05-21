export type TypeMessage =
  | 'presentation_projet'
  | 'envoi_dossier'
  | 'remerciement_post_evenement'
  | 'proposition_visio'
  | 'relance_simple'
  | 'suivi_partenariat'
  | 'envoi_ressources'
  | 'reponse_institutionnelle';

export interface TemplateEmail {
  idTemplate: number;
  nomTemplate: string;
  projetAssocie: number | null;
  typeMessage: TypeMessage;
  objetEmail: string;
  corpsTemplate: string;
  lienDossier: string | null;
  pieceJointeReference: string | null;
  signatureType: string | null;
  actif: boolean;
  notesUsage: string | null;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateTemplateEmailInput {
  nomTemplate: string;
  projetAssocie?: number;
  typeMessage: TypeMessage;
  objetEmail: string;
  corpsTemplate: string;
  lienDossier?: string;
  pieceJointeReference?: string;
  signatureType?: string;
  notesUsage?: string;
}

export interface UpdateTemplateEmailInput {
  nomTemplate?: string;
  projetAssocie?: number | null;
  typeMessage?: TypeMessage;
  objetEmail?: string;
  corpsTemplate?: string;
  lienDossier?: string | null;
  pieceJointeReference?: string | null;
  signatureType?: string | null;
  notesUsage?: string | null;
  actif?: boolean;
}

export interface ListTemplatesFilters {
  q?: string;
  typeMessage?: TypeMessage;
  projetAssocie?: number;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}

export interface RenderTemplateInput {
  contactId?: number;
  projetId?: number;
  evenementId?: number;
  lienDossier?: string;
  signature?: string;
  /**
   * Surcharges manuelles ad-hoc (ex: `{ organisation: "Nom personnalisé" }`).
   * Prennent le pas sur tout, y compris ce qui aurait été dérivé du contact.
   */
  overrides?: Record<string, string>;
}

export interface RenderedTemplate {
  objetEmail: string;
  corpsEmail: string;
  variables: Record<string, string>;
}
