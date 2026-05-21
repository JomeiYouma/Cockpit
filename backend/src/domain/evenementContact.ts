export interface EvenementContact {
  idEvenementContact: number;
  evenement: number;
  contact: number;
  role: string | null;
  notes: string | null;
  dateCreation: Date;
}

export interface EvenementContactWithContact {
  idEvenementContact: number;
  role: string | null;
  notes: string | null;
  dateCreation: Date;
  contact: {
    idContact: number;
    prenom: string | null;
    nom: string | null;
    nomComplet: string;
    emailPrincipal: string | null;
    fonction: string | null;
    categorie: string;
    sousCategorie: string | null;
    actif: boolean;
  };
}

export interface EvenementContactWithEvenement {
  idEvenementContact: number;
  role: string | null;
  notes: string | null;
  dateCreation: Date;
  evenement: {
    idEvenement: number;
    nomEvenement: string;
    typeEvenement: string | null;
    dateDebut: string | null;
    dateFin: string | null;
    lieu: string | null;
    ville: string | null;
  };
}

export interface AttachEvenementContactInput {
  contact: number;
  role?: string;
  notes?: string;
}

export interface UpdateEvenementContactInput {
  role?: string | null;
  notes?: string | null;
}
