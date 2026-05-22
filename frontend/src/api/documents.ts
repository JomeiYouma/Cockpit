import { apiGet, apiPatch, apiDelete, api } from './client';
import type { PaginatedResult } from '@/types/api';

export interface Document {
  idDocument: number;
  nom: string;
  description: string | null;
  categorie: string | null;
  nomFichier: string;
  cheminStockage: string;
  typeMime: string | null;
  tailleOctets: number;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  evenementAssocie: number | null;
  uploadedBy: number | null;
  dateCreation: string;
}

export interface ListDocumentsParams {
  q?: string;
  categorie?: string;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  evenementAssocie?: number;
  page?: number;
  pageSize?: number;
}

export interface UploadDocumentInput {
  fichier: File;
  nom?: string;
  description?: string;
  categorie?: string;
  contactAssocie?: number;
  organisationAssociee?: number;
  projetAssocie?: number;
  evenementAssocie?: number;
}

export interface UpdateDocumentInput {
  nom?: string;
  description?: string | null;
  categorie?: string | null;
  contactAssocie?: number | null;
  organisationAssociee?: number | null;
  projetAssocie?: number | null;
  evenementAssocie?: number | null;
}

export const documentsApi = {
  list: (params?: ListDocumentsParams) =>
    apiGet<PaginatedResult<Document>>('/api/documents', params),

  getById: (id: number) => apiGet<{ document: Document }>(`/api/documents/${id}`),

  upload: (input: UploadDocumentInput) => {
    const fd = new FormData();
    fd.append('fichier', input.fichier);
    if (input.nom) fd.append('nom', input.nom);
    if (input.description) fd.append('description', input.description);
    if (input.categorie) fd.append('categorie', input.categorie);
    if (input.contactAssocie) fd.append('contactAssocie', String(input.contactAssocie));
    if (input.organisationAssociee)
      fd.append('organisationAssociee', String(input.organisationAssociee));
    if (input.projetAssocie) fd.append('projetAssocie', String(input.projetAssocie));
    if (input.evenementAssocie)
      fd.append('evenementAssocie', String(input.evenementAssocie));
    return api<{ document: Document }>('/api/documents', { method: 'POST', body: fd });
  },

  update: (id: number, patch: UpdateDocumentInput) =>
    apiPatch<{ document: Document }>(`/api/documents/${id}`, patch),

  remove: (id: number) => apiDelete<void>(`/api/documents/${id}`),

  downloadUrl: (id: number) => `/api/documents/${id}/download`,
};
