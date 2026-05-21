import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  actionsApi,
  type CreateActionInput,
  type ListActionsParams,
  type UpdateActionInput,
} from '@/api/actions';

export const actionsKeys = {
  all: ['actions'] as const,
  list: (params?: ListActionsParams) => ['actions', 'list', params] as const,
  detail: (id: number) => ['actions', 'detail', id] as const,
};

export function useActionsList(params?: ListActionsParams) {
  return useQuery({
    queryKey: actionsKeys.list(params),
    queryFn: () => actionsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useAction(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? actionsKeys.detail(id) : ['actions', 'detail', 'undefined'],
    queryFn: () => actionsApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateActionInput) => actionsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: actionsKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useUpdateAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateActionInput }) =>
      actionsApi.update(id, patch),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: actionsKeys.all });
      qc.invalidateQueries({ queryKey: actionsKeys.detail(vars.id) });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useDeleteAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => actionsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: actionsKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}
