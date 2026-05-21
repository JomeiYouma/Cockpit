export type TypeOrganisation =
  | 'entreprise'
  | 'agence'
  | 'freelance'
  | 'asso'
  | 'collectivite'
  | 'equipe_gaming'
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
  referentInterne: number | null;
  notes: string | null;
  actif: boolean;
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
  referentInterne?: number;
  notes?: string;
}

export interface UpdateOrganisationInput {
  nomOrganisation?: string;
  typeOrganisation?: TypeOrganisation | null;
  siteWeb?: string | null;
  territoire?: string | null;
  ville?: string | null;
  pays?: string | null;
  description?: string | null;
  referentInterne?: number | null;
  notes?: string | null;
  actif?: boolean;
}

export interface ListOrganisationsFilters {
  q?: string;
  typeOrganisation?: TypeOrganisation;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
