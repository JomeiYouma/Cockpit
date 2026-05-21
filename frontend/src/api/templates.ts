import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { PaginatedResult } from '@/types/api';

export type TypeMessage =
  | 'presentation_projet'
  | 'envoi_dossier'
  | 'remerciement_post_evenement'
  | 'proposition_visio'
  | 'relance_simple'
  | 'suivi_partenariat'
  | 'envoi_ressources'
  | 'reponse_institutionnelle';

export interface TemplateEmail {
  idTemplate: number;
  nomTemplate: string;
  projetAssocie: number | null;
  typeMessage: TypeMessage;
  objetEmail: string;
  corpsTemplate: string;
  lienDossier: string | null;
  pieceJointeReference: string | null;
  signatureType: string | null;
  actif: boolean;
  notesUsage: string | null;
  dateCreation: string;
  dateMaj: string;
}

export interface ListTemplatesParams {
  q?: string;
  typeMessage?: TypeMessage;
  projetAssocie?: number;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export type CreateTemplateInput = {
  nomTemplate: string;
  typeMessage: TypeMessage;
  objetEmail: string;
  corpsTemplate: string;
  projetAssocie?: number;
  lienDossier?: string;
  pieceJointeReference?: string;
  signatureType?: string;
  notesUsage?: string;
};

export type UpdateTemplateInput = Partial<CreateTemplateInput> & { actif?: boolean };

export interface RenderTemplateInput {
  contactId?: number;
  projetId?: number;
  evenementId?: number;
  lienDossier?: string;
  signature?: string;
  overrides?: Record<string, string>;
}

export interface RenderedTemplate {
  objetEmail: string;
  corpsEmail: string;
  variables: Record<string, string>;
}

export const templatesApi = {
  list: (params?: ListTemplatesParams) =>
    apiGet<PaginatedResult<TemplateEmail>>('/api/templates', params),
  getById: (id: number) =>
    apiGet<{ template: TemplateEmail }>(`/api/templates/${id}`),
  variables: (id: number) =>
    apiGet<{ variables: string[] }>(`/api/templates/${id}/variables`),
  create: (input: CreateTemplateInput) =>
    apiPost<{ template: TemplateEmail }>('/api/templates', input),
  update: (id: number, patch: UpdateTemplateInput) =>
    apiPatch<{ template: TemplateEmail }>(`/api/templates/${id}`, patch),
  deactivate: (id: number) =>
    apiDelete<{ template: TemplateEmail }>(`/api/templates/${id}`),
  render: (id: number, input: RenderTemplateInput) =>
    apiPost<RenderedTemplate>(`/api/templates/${id}/render`, input),
};
