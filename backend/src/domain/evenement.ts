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
  objectifAtelier21: string | null;
  documentsAEnvoyer: string | null;
  bilanRapide: string | null;
  nombreContactsGeneres: number;
  customData: Record<string, unknown>;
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
  objectifAtelier21?: string;
  documentsAEnvoyer?: string;
  bilanRapide?: string;
  nombreContactsGeneres?: number;
  customData?: Record<string, unknown>;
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
  objectifAtelier21?: string | null;
  documentsAEnvoyer?: string | null;
  bilanRapide?: string | null;
  nombreContactsGeneres?: number;
  customData?: Record<string, unknown>;
}

export interface ListEvenementsFilters {
  q?: string;
  projetPrincipal?: number;
  ville?: string;
  dateDebutDu?: string;
  dateDebutAu?: string;
  page: number;
  pageSize: number;
}
