import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  projetsApi,
  type CreateProjetInput,
  type ListProjetsParams,
  type UpdateProjetInput,
} from '@/api/projets';

export const projetsKeys = {
  all: ['projets'] as const,
  list: (params?: ListProjetsParams) => ['projets', 'list', params] as const,
  detail: (id: number) => ['projets', 'detail', id] as const,
};

export function useProjetsList(params?: ListProjetsParams) {
  return useQuery({
    queryKey: projetsKeys.list(params),
    queryFn: () => projetsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useProjetsForSelect() {
  return useQuery({
    queryKey: projetsKeys.list({ pageSize: 200, actif: true }),
    queryFn: () => projetsApi.list({ pageSize: 200, actif: true }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useProjet(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? projetsKeys.detail(id) : ['projets', 'detail', 'undefined'],
    queryFn: () => projetsApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateProjet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjetInput) => projetsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: projetsKeys.all }),
  });
}

export function useUpdateProjet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateProjetInput }) =>
      projetsApi.update(id, patch),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: projetsKeys.all });
      qc.invalidateQueries({ queryKey: projetsKeys.detail(vars.id) });
    },
  });
}

export function useDeactivateProjet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => projetsApi.deactivate(id),
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: projetsKeys.all });
      qc.invalidateQueries({ queryKey: projetsKeys.detail(id) });
    },
  });
}
