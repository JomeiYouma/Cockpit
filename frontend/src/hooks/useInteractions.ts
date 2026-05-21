import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  interactionsApi,
  type CreateInteractionInput,
  type ListInteractionsParams,
  type UpdateInteractionInput,
} from '@/api/interactions';

export const interactionsKeys = {
  all: ['interactions'] as const,
  list: (params?: ListInteractionsParams) =>
    ['interactions', 'list', params] as const,
  detail: (id: number) => ['interactions', 'detail', id] as const,
};

export function useInteractionsList(params?: ListInteractionsParams) {
  return useQuery({
    queryKey: interactionsKeys.list(params),
    queryFn: () => interactionsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useInteraction(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? interactionsKeys.detail(id) : ['interactions', 'detail', 'undefined'],
    queryFn: () => interactionsApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInteractionInput) => interactionsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: interactionsKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useUpdateInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateInteractionInput }) =>
      interactionsApi.update(id, patch),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: interactionsKeys.all });
      qc.invalidateQueries({ queryKey: interactionsKeys.detail(vars.id) });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useDeleteInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => interactionsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: interactionsKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}
