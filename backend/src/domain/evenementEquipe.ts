export interface EvenementEquipe {
  idEvenementEquipe: number;
  evenement: number;
  userInterne: number;
}

export interface EvenementEquipeWithUser {
  idEvenementEquipe: number;
  userInterne: number;
  user: {
    idUser: number;
    email: string;
    nomComplet: string;
    role: string;
    actif: boolean;
  };
}

export interface AttachEvenementEquipeInput {
  userInterne: number;
}
