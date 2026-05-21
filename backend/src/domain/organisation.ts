export type TypeOrganisation =
  | 'association'
  | 'collectivite'
  | 'etablissement_public'
  | 'universite_ecole'
  | 'laboratoire'
  | 'entreprise'
  | 'fondation'
  | 'media'
  | 'festival_lieu_culturel'
  | 'reseau'
  | 'autre';

export interface Organisation {
  idOrganisation: number;
  nomOrganisation: string;
  typeOrganisation: TypeOrganisation | null;
  siteWeb: string | null;
  territoire: string | null;
  ville: string | null;
  pays: string | null;
  description: string | null;
  statutRelation: string | null;
  referentInterne: number | null;
  potentielCollaboration: string | null;
  notes: string | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateOrganisationInput {
  nomOrganisation: string;
  typeOrganisation?: TypeOrganisation;
  siteWeb?: string;
  territoire?: string;
  ville?: string;
  pays?: string;
  description?: string;
  statutRelation?: string;
  referentInterne?: number;
  potentielCollaboration?: string;
  notes?: string;
  customData?: Record<string, unknown>;
}

export interface UpdateOrganisationInput {
  nomOrganisation?: string;
  typeOrganisation?: TypeOrganisation | null;
  siteWeb?: string | null;
  territoire?: string | null;
  ville?: string | null;
  pays?: string | null;
  description?: string | null;
  statutRelation?: string | null;
  referentInterne?: number | null;
  potentielCollaboration?: string | null;
  notes?: string | null;
  actif?: boolean;
  customData?: Record<string, unknown>;
}

export interface ListOrganisationsFilters {
  q?: string;
  typeOrganisation?: TypeOrganisation;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
