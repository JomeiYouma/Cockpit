import { useQuery } from '@tanstack/react-query';
import { vuesApi, type VueParams } from '@/api/vues';
import type { CategorieContact } from '@/types/api';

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

export const useTachesCetteSemaine = (params?: VueParams) =>
  useQuery({
    queryKey: ['vues', 'taches-cette-semaine', params],
    queryFn: () => vuesApi.tachesCetteSemaine(params),
  });

export const useTachesEnRetard = (params?: VueParams) =>
  useQuery({
    queryKey: ['vues', 'taches-en-retard', params],
    queryFn: () => vuesApi.tachesEnRetard(params),
  });

export const useContactsParCategorie = (
  categorie: CategorieContact,
  params?: VueParams,
) =>
  useQuery({
    queryKey: ['vues', 'par-categorie', categorie, params],
    queryFn: () => vuesApi.parCategorie(categorie, params),
  });
