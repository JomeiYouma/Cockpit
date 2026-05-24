import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { PaginatedResult } from '@/types/api';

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
  dateCreation: string;
  dateMaj: string;
}

export interface ListNotesParams {
  q?: string;
  actif?: boolean | 'all';
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  tacheAssociee?: number;
  page?: number;
  pageSize?: number;
}

export interface CreateNoteInput {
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

export const notesApi = {
  list: (params?: ListNotesParams) =>
    apiGet<PaginatedResult<Note>>('/api/notes', params),

  getById: (id: number) => apiGet<{ note: Note }>(`/api/notes/${id}`),

  create: (input: CreateNoteInput) => apiPost<{ note: Note }>('/api/notes', input),

  update: (id: number, patch: UpdateNoteInput) =>
    apiPatch<{ note: Note }>(`/api/notes/${id}`, patch),

  remove: (id: number) => apiDelete<void>(`/api/notes/${id}`),
};
