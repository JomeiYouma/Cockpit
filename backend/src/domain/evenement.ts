export interface Evenement {
  idEvenement: number;
  nomEvenement: string;
  typeEvenement: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  lieu: string | null;
  ville: string | null;
  organisateur: string | null;
  projetPrincipal: number | null;
  objectif: string | null;
  bilanRapide: string | null;
  nombreContactsGeneres: number;
  dateCreation: Date;
}

export interface CreateEvenementInput {
  nomEvenement: string;
  typeEvenement?: string;
  dateDebut?: string;
  dateFin?: string;
  lieu?: string;
  ville?: string;
  organisateur?: string;
  projetPrincipal?: number;
  objectif?: string;
  bilanRapide?: string;
  nombreContactsGeneres?: number;
}

export interface UpdateEvenementInput {
  nomEvenement?: string;
  typeEvenement?: string | null;
  dateDebut?: string | null;
  dateFin?: string | null;
  lieu?: string | null;
  ville?: string | null;
  organisateur?: string | null;
  projetPrincipal?: number | null;
  objectif?: string | null;
  bilanRapide?: string | null;
  nombreContactsGeneres?: number;
}

export interface ListEvenementsFilters {
  q?: string;
  projetPrincipal?: number;
  ville?: string;
  dateDebutDu?: string;
  dateDebutAu?: string;
  ordre?: 'date_asc' | 'date_desc';
  page: number;
  pageSize: number;
}
