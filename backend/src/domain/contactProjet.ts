export type RoleContactProjet =
  | 'partenaire_potentiel'
  | 'partenaire_actif'
  | 'prescripteur'
  | 'commanditaire'
  | 'financeur'
  | 'intervenant'
  | 'chercheur'
  | 'participant'
  | 'presse'
  | 'diffuseur';

export type NiveauInteret = 'faible' | 'moyen' | 'fort' | 'partenaire';

export type StatutLienContactProjet = 'prospect' | 'actif' | 'inactif' | 'archive';

export interface ContactProjet {
  idContactProjet: number;
  contact: number;
  projet: number;
  roleDansProjet: RoleContactProjet | null;
  niveauInteret: NiveauInteret | null;
  statutLien: StatutLienContactProjet | null;
  notes: string | null;
  dateCreation: Date;
}

export interface ContactProjetWithContact {
  idContactProjet: number;
  roleDansProjet: RoleContactProjet | null;
  niveauInteret: NiveauInteret | null;
  statutLien: StatutLienContactProjet | null;
  notes: string | null;
  dateCreation: Date;
  contact: {
    idContact: number;
    prenom: string | null;
    nom: string | null;
    nomComplet: string;
    emailPrincipal: string | null;
    fonction: string | null;
    organisationPrincipale: number | null;
    statutContact: string;
    actif: boolean;
  };
}

export interface ContactProjetWithProjet {
  idContactProjet: number;
  roleDansProjet: RoleContactProjet | null;
  niveauInteret: NiveauInteret | null;
  statutLien: StatutLienContactProjet | null;
  notes: string | null;
  dateCreation: Date;
  projet: {
    idProjet: number;
    nomProjet: string;
    codeProjet: string;
    actif: boolean;
  };
}

export interface AttachContactProjetInput {
  contact: number;
  roleDansProjet?: RoleContactProjet;
  niveauInteret?: NiveauInteret;
  statutLien?: StatutLienContactProjet;
  notes?: string;
}

export interface UpdateContactProjetInput {
  roleDansProjet?: RoleContactProjet | null;
  niveauInteret?: NiveauInteret | null;
  statutLien?: StatutLienContactProjet | null;
  notes?: string | null;
}
