export interface Note {
  idNote: number;
  idUser: number;
  titre: string;
  contenuMarkdown: string;
  tags: string[];
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  tacheAssociee: number | null;
  actif: boolean;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateNoteInput {
  idUser: number;
  titre: string;
  contenuMarkdown?: string;
  tags?: string[];
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  tacheAssociee?: number;
}

export interface UpdateNoteInput {
  titre?: string;
  contenuMarkdown?: string;
  tags?: string[];
  contactAssocie?: number | null;
  organisationAssociee?: number | null;
  projetAssocie?: number | null;
  tacheAssociee?: number | null;
  actif?: boolean;
}

export interface ListNotesFilters {
  q?: string;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  tacheAssociee?: number;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
