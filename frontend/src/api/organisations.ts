import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type {
  Organisation,
  PaginatedResult,
  TypeOrganisation,
  StatutRelationOrganisationProjet,
  TypeRelationOrganisationProjet,
} from '@/types/api';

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
  referentInterne: number;
  notes: string;
}>;

export type UpdateOrganisationInput = CreateOrganisationInput & { actif?: boolean };

export interface OrganisationProjetLinkInverse {
  idOrganisationProjet: number;
  typeRelation: TypeRelationOrganisationProjet | null;
  statutRelation: StatutRelationOrganisationProjet | null;
  notes: string | null;
  dateCreation: string;
  projet: {
    idProjet: number;
    nomProjet: string;
    codeProjet: string;
    actif: boolean;
  };
}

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

  listProjets: (id: number) =>
    apiGet<{ items: OrganisationProjetLinkInverse[] }>(`/api/organisations/${id}/projets`),
};
