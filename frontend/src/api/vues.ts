import { apiGet } from './client';
import type { PaginatedResult, Contact, Action, Interaction, Organisation } from '@/types/api';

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

  actionsCetteSemaine: (params?: VueParams) =>
    apiGet<PaginatedResult<Action>>('/api/vues/actions-cette-semaine', params),

  actionsEnRetard: (params?: VueParams) =>
    apiGet<PaginatedResult<Action>>('/api/vues/actions-en-retard', params),

  parMetier: (metier: string, params?: VueParams) =>
    apiGet<PaginatedResult<Contact | Organisation> & { kind: 'contacts' | 'organisations'; metier: string }>(
      `/api/vues/par-metier/${metier}`,
      params,
    ),
};
