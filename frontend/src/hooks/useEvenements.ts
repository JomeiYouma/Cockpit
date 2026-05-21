import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  evenementsApi,
  type CreateEvenementInput,
  type ListEvenementsParams,
  type UpdateEvenementInput,
} from '@/api/evenements';

export const evenementsKeys = {
  all: ['evenements'] as const,
  list: (params?: ListEvenementsParams) => ['evenements', 'list', params] as const,
  detail: (id: number) => ['evenements', 'detail', id] as const,
};

export function useEvenementsList(params?: ListEvenementsParams) {
  return useQuery({
    queryKey: evenementsKeys.list(params),
    queryFn: () => evenementsApi.list(params),
    placeholderData: (p) => p,
  });
}

export function useEvenementsForSelect() {
  return useQuery({
    queryKey: evenementsKeys.list({ pageSize: 200 }),
    queryFn: () => evenementsApi.list({ pageSize: 200 }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateEvenement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEvenementInput) => evenementsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: evenementsKeys.all }),
  });
}

export function useUpdateEvenement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateEvenementInput }) =>
      evenementsApi.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: evenementsKeys.all }),
  });
}

export function useDeleteEvenement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => evenementsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: evenementsKeys.all }),
  });
}
