export type RoleUser = 'admin' | 'membre' | 'lecteur';

export interface User {
  idUser: number;
  email: string;
  nomComplet: string;
  googleSub: string | null;
  role: RoleUser;
  actif: boolean;
  derniereConnexion: Date | null;
  dateCreation: Date;
  dateMaj: Date;
}

export interface UpsertGoogleUserInput {
  googleSub: string;
  email: string;
  nomComplet: string;
  initialRole: RoleUser;
  initialActif: boolean;
}

export interface UpdateUserInput {
  role?: RoleUser;
  actif?: boolean;
  nomComplet?: string;
}

export interface GoogleTokens {
  refreshToken: string | null;
  accessToken: string | null;
  expiry: Date | null;
}

export interface StoreGoogleTokensInput {
  refreshToken?: string | null;
  accessToken?: string | null;
  expiry?: Date | null;
}
