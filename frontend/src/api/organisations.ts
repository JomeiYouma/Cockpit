import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { Organisation, PaginatedResult, TypeOrganisation } from '@/types/api';

export interface ListOrganisationsParams {
  q?: string;
  typeOrganisation?: TypeOrganisation;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export type CreateOrganisationInput = Partial<{
  nomOrganisation: string;
  typeOrganisation: TypeOrganisation;
  siteWeb: string;
  territoire: string;
  ville: string;
  pays: string;
  description: string;
  statutRelation: string;
  referentInterne: number;
  potentielCollaboration: string;
  notes: string;
}>;

export type UpdateOrganisationInput = CreateOrganisationInput & { actif?: boolean };

export const organisationsApi = {
  list: (params?: ListOrganisationsParams) =>
    apiGet<PaginatedResult<Organisation>>('/api/organisations', params),

  getById: (id: number) =>
    apiGet<{ organisation: Organisation }>(`/api/organisations/${id}`),

  create: (input: CreateOrganisationInput, force = false) =>
    apiPost<{ organisation: Organisation }>('/api/organisations', input, { force }),

  update: (id: number, patch: UpdateOrganisationInput) =>
    apiPatch<{ organisation: Organisation }>(`/api/organisations/${id}`, patch),

  deactivate: (id: number) =>
    apiDelete<{ organisation: Organisation }>(`/api/organisations/${id}`),
};
