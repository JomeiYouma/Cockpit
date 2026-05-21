import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type {
  PaginatedResult,
  Priorite,
  Projet,
  RoleContactProjet,
  NiveauInteret,
  StatutLienContactProjet,
  TypeRelationOrganisationProjet,
  StatutRelationOrganisationProjet,
} from '@/types/api';

export type {
  RoleContactProjet,
  NiveauInteret,
  StatutLienContactProjet,
  TypeRelationOrganisationProjet,
  StatutRelationOrganisationProjet,
};

export interface ListProjetsParams {
  q?: string;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export type CreateProjetInput = {
  nomProjet: string;
  codeProjet: string;
  typeProjet?: string;
  descriptionCourte?: string;
  responsableInterne?: number;
  coResponsable?: number;
  phaseProjet?: string;
  priorite?: Priorite;
  dateDebut?: string;
  dateFin?: string;
  publicsCibles?: string;
  lienDossier?: string;
};

export type UpdateProjetInput = Partial<Omit<CreateProjetInput, 'codeProjet'>> & {
  actif?: boolean;
};

export interface ContactProjetLink {
  idContactProjet: number;
  roleDansProjet: RoleContactProjet | null;
  niveauInteret: NiveauInteret | null;
  statutLien: StatutLienContactProjet | null;
  notes: string | null;
  dateCreation: string;
  contact: {
    idContact: number;
    prenom: string | null;
    nom: string | null;
    nomComplet: string;
    emailPrincipal: string | null;
    fonction: string | null;
    organisationPrincipale: number | null;
    statutContact: string;
    actif: boolean;
  };
}

export interface OrganisationProjetLink {
  idOrganisationProjet: number;
  typeRelation: TypeRelationOrganisationProjet | null;
  statutRelation: StatutRelationOrganisationProjet | null;
  notes: string | null;
  dateCreation: string;
  organisation: {
    idOrganisation: number;
    nomOrganisation: string;
    typeOrganisation: string | null;
    siteWeb: string | null;
    ville: string | null;
    pays: string | null;
    actif: boolean;
  };
}

export interface AttachContactInput {
  contact: number;
  roleDansProjet?: RoleContactProjet;
  niveauInteret?: NiveauInteret;
  statutLien?: StatutLienContactProjet;
  notes?: string;
}

export interface UpdateContactProjetInput {
  roleDansProjet?: RoleContactProjet | null;
  niveauInteret?: NiveauInteret | null;
  statutLien?: StatutLienContactProjet | null;
  notes?: string | null;
}

export interface AttachOrganisationInput {
  organisation: number;
  typeRelation?: TypeRelationOrganisationProjet;
  statutRelation?: StatutRelationOrganisationProjet;
  notes?: string;
}

export interface UpdateOrganisationProjetInput {
  typeRelation?: TypeRelationOrganisationProjet | null;
  statutRelation?: StatutRelationOrganisationProjet | null;
  notes?: string | null;
}

export const projetsApi = {
  list: (params?: ListProjetsParams) =>
    apiGet<PaginatedResult<Projet>>('/api/projets', params),

  getById: (id: number) =>
    apiGet<{ projet: Projet }>(`/api/projets/${id}`),

  getByCode: (code: string) =>
    apiGet<{ projet: Projet }>(`/api/projets/code/${code}`),

  create: (input: CreateProjetInput) =>
    apiPost<{ projet: Projet }>('/api/projets', input),

  update: (id: number, patch: UpdateProjetInput) =>
    apiPatch<{ projet: Projet }>(`/api/projets/${id}`, patch),

  deactivate: (id: number) =>
    apiDelete<{ projet: Projet }>(`/api/projets/${id}`),

  // Junctions: contacts
  listContacts: (projetId: number) =>
    apiGet<{ items: ContactProjetLink[] }>(`/api/projets/${projetId}/contacts`),

  attachContact: (projetId: number, input: AttachContactInput) =>
    apiPost<{ link: ContactProjetLink }>(`/api/projets/${projetId}/contacts`, input),

  updateContactLink: (projetId: number, linkId: number, patch: UpdateContactProjetInput) =>
    apiPatch<{ link: ContactProjetLink }>(
      `/api/projets/${projetId}/contacts/${linkId}`,
      patch,
    ),

  detachContact: (projetId: number, linkId: number) =>
    apiDelete<void>(`/api/projets/${projetId}/contacts/${linkId}`),

  // Junctions: organisations
  listOrganisations: (projetId: number) =>
    apiGet<{ items: OrganisationProjetLink[] }>(`/api/projets/${projetId}/organisations`),

  attachOrganisation: (projetId: number, input: AttachOrganisationInput) =>
    apiPost<{ link: OrganisationProjetLink }>(
      `/api/projets/${projetId}/organisations`,
      input,
    ),

  updateOrganisationLink: (
    projetId: number,
    linkId: number,
    patch: UpdateOrganisationProjetInput,
  ) =>
    apiPatch<{ link: OrganisationProjetLink }>(
      `/api/projets/${projetId}/organisations/${linkId}`,
      patch,
    ),

  detachOrganisation: (projetId: number, linkId: number) =>
    apiDelete<void>(`/api/projets/${projetId}/organisations/${linkId}`),
};
