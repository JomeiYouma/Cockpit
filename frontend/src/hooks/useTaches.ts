import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  tachesApi,
  type CreateTacheInput,
  type ListTachesParams,
  type UpdateTacheInput,
} from '@/api/taches';

export const tachesKeys = {
  all: ['taches'] as const,
  list: (params?: ListTachesParams) => ['taches', 'list', params] as const,
  detail: (id: number) => ['taches', 'detail', id] as const,
};

export function useTachesList(params?: ListTachesParams) {
  return useQuery({
    queryKey: tachesKeys.list(params),
    queryFn: () => tachesApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useTache(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? tachesKeys.detail(id) : ['taches', 'detail', 'undefined'],
    queryFn: () => tachesApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateTache() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTacheInput) => tachesApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tachesKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useUpdateTache() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateTacheInput }) =>
      tachesApi.update(id, patch),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: tachesKeys.all });
      qc.invalidateQueries({ queryKey: tachesKeys.detail(vars.id) });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useDeleteTache() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => tachesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tachesKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}
