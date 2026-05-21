export type TypeRelationOrganisationProjet =
  | 'client'
  | 'prestataire'
  | 'partenaire'
  | 'sponsor'
  | 'contact'
  | 'autre';

export type StatutRelationOrganisationProjet =
  | 'prospect'
  | 'contact_etabli'
  | 'actif'
  | 'inactif'
  | 'archive';

export interface OrganisationProjet {
  idOrganisationProjet: number;
  organisation: number;
  projet: number;
  typeRelation: TypeRelationOrganisationProjet | null;
  statutRelation: StatutRelationOrganisationProjet | null;
  notes: string | null;
  dateCreation: Date;
}

export interface OrganisationProjetWithOrganisation {
  idOrganisationProjet: number;
  typeRelation: TypeRelationOrganisationProjet | null;
  statutRelation: StatutRelationOrganisationProjet | null;
  notes: string | null;
  dateCreation: Date;
  organisation: {
    idOrganisation: number;
    nomOrganisation: string;
    typeOrganisation: string | null;
    siteWeb: string | null;
    ville: string | null;
    pays: string | null;
    actif: boolean;
  };
}

export interface OrganisationProjetWithProjet {
  idOrganisationProjet: number;
  typeRelation: TypeRelationOrganisationProjet | null;
  statutRelation: StatutRelationOrganisationProjet | null;
  notes: string | null;
  dateCreation: Date;
  projet: {
    idProjet: number;
    nomProjet: string;
    codeProjet: string;
    actif: boolean;
  };
}

export interface AttachOrganisationProjetInput {
  organisation: number;
  typeRelation?: TypeRelationOrganisationProjet;
  statutRelation?: StatutRelationOrganisationProjet;
  notes?: string;
}

export interface UpdateOrganisationProjetInput {
  typeRelation?: TypeRelationOrganisationProjet | null;
  statutRelation?: StatutRelationOrganisationProjet | null;
  notes?: string | null;
}
