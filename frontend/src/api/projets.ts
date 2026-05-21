import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { PaginatedResult, Projet } from '@/types/api';

export type Priorite = 'basse' | 'moyenne' | 'haute' | 'critique';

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
  documentsReference?: string;
  lienDossier?: string;
};

export type UpdateProjetInput = Partial<Omit<CreateProjetInput, 'codeProjet'>> & {
  actif?: boolean;
};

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
};
