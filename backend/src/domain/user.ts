export type RoleUser = 'admin' | 'membre' | 'lecteur';

export interface User {
  idUser: number;
  email: string;
  nomComplet: string;
  /** Sub du compte Google lié (optionnel, sert aux intégrations Gmail/Calendar, pas au login). */
  googleSub: string | null;
  role: RoleUser;
  actif: boolean;
  derniereConnexion: Date | null;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateUserWithPasswordInput {
  email: string;
  nomComplet: string;
  motDePasseHash: string;
  role: RoleUser;
  actif: boolean;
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

export interface LinkGoogleAccountInput {
  userId: number;
  googleSub: string;
}
