import { useQuery } from '@tanstack/react-query';
import { vuesApi, type VueParams } from '@/api/vues';

export const useContactsAQualifier = (params?: VueParams) =>
  useQuery({
    queryKey: ['vues', 'contacts-a-qualifier', params],
    queryFn: () => vuesApi.contactsAQualifier(params),
  });

export const useContactsSansSuivi = (params?: VueParams & { moisInactivite?: number }) =>
  useQuery({
    queryKey: ['vues', 'contacts-sans-suivi', params],
    queryFn: () => vuesApi.contactsSansSuivi(params),
  });

export const useInteractionsRecentes = (params?: VueParams & { jours?: number }) =>
  useQuery({
    queryKey: ['vues', 'interactions-recentes', params],
    queryFn: () => vuesApi.interactionsRecentes(params),
  });

export const useActionsCetteSemaine = (params?: VueParams) =>
  useQuery({
    queryKey: ['vues', 'actions-cette-semaine', params],
    queryFn: () => vuesApi.actionsCetteSemaine(params),
  });

export const useActionsEnRetard = (params?: VueParams) =>
  useQuery({
    queryKey: ['vues', 'actions-en-retard', params],
    queryFn: () => vuesApi.actionsEnRetard(params),
  });
