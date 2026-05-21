export type StatutContact =
  | 'nouveau'
  | 'a_qualifier'
  | 'qualifie'
  | 'partenaire_en_discussion'
  | 'partenaire_actif'
  | 'client_commanditaire'
  | 'financeur'
  | 'presse'
  | 'chercheur'
  | 'intervenant'
  | 'alumni'
  | 'inactif';

export type NiveauRelation = 'froid' | 'tiede' | 'chaud' | 'strategique';

export interface Contact {
  idContact: number;
  prenom: string | null;
  nom: string | null;
  nomComplet: string;
  emailPrincipal: string | null;
  emailSecondaire: string | null;
  telephone: string | null;
  fonction: string | null;
  organisationPrincipale: number | null;
  statutContact: StatutContact;
  niveauRelation: NiveauRelation | null;
  proprietaireInterne: number | null;
  sourceInitiale: string | null;
  consentementMailing: boolean;
  dateConsentement: Date | null;
  origineConsentement: string | null;
  notesGenerales: string | null;
  dernierContactDate: Date | null;
  prochaineActionDate: Date | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateContactInput {
  prenom?: string;
  nom?: string;
  emailPrincipal?: string;
  emailSecondaire?: string;
  telephone?: string;
  fonction?: string;
  organisationPrincipale?: number;
  statutContact?: StatutContact;
  niveauRelation?: NiveauRelation;
  proprietaireInterne?: number;
  sourceInitiale?: string;
  consentementMailing?: boolean;
  dateConsentement?: string;
  origineConsentement?: string;
  notesGenerales?: string;
  dernierContactDate?: string;
  prochaineActionDate?: string;
  customData?: Record<string, unknown>;
}

export interface UpdateContactInput {
  prenom?: string | null;
  nom?: string | null;
  emailPrincipal?: string | null;
  emailSecondaire?: string | null;
  telephone?: string | null;
  fonction?: string | null;
  organisationPrincipale?: number | null;
  statutContact?: StatutContact;
  niveauRelation?: NiveauRelation | null;
  proprietaireInterne?: number | null;
  sourceInitiale?: string | null;
  consentementMailing?: boolean;
  dateConsentement?: string | null;
  origineConsentement?: string | null;
  notesGenerales?: string | null;
  dernierContactDate?: string | null;
  prochaineActionDate?: string | null;
  actif?: boolean;
  customData?: Record<string, unknown>;
}

export interface ListContactsFilters {
  q?: string;
  statutContact?: StatutContact;
  organisationPrincipale?: number;
  proprietaireInterne?: number;
  consentementMailing?: boolean;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
