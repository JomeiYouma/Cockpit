import { apiGet } from './client';
import type {
  CategorieContact,
  Contact,
  Interaction,
  PaginatedResult,
  Tache,
} from '@/types/api';

export interface VueParams {
  page?: number;
  pageSize?: number;
}

export const vuesApi = {
  contactsAQualifier: (params?: VueParams) =>
    apiGet<PaginatedResult<Contact>>('/api/vues/contacts-a-qualifier', params),

  contactsSansSuivi: (params?: VueParams & { moisInactivite?: number }) =>
    apiGet<PaginatedResult<Contact> & { moisInactivite: number }>(
      '/api/vues/contacts-sans-suivi',
      params,
    ),

  interactionsRecentes: (params?: VueParams & { jours?: number }) =>
    apiGet<PaginatedResult<Interaction> & { jours: number }>(
      '/api/vues/interactions-recentes',
      params,
    ),

  tachesCetteSemaine: (params?: VueParams) =>
    apiGet<PaginatedResult<Tache>>('/api/vues/taches-cette-semaine', params),

  tachesEnRetard: (params?: VueParams) =>
    apiGet<PaginatedResult<Tache>>('/api/vues/taches-en-retard', params),

  parCategorie: (categorie: CategorieContact, params?: VueParams) =>
    apiGet<PaginatedResult<Contact> & { kind: 'contacts'; categorie: CategorieContact }>(
      `/api/vues/par-categorie/${categorie}`,
      params,
    ),
};
