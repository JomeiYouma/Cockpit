import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  organisationsApi,
  type CreateOrganisationInput,
  type ListOrganisationsParams,
  type UpdateOrganisationInput,
} from '@/api/organisations';

export const organisationsKeys = {
  all: ['organisations'] as const,
  list: (params?: ListOrganisationsParams) =>
    ['organisations', 'list', params] as const,
  detail: (id: number) => ['organisations', 'detail', id] as const,
};

export function useOrganisationsList(params?: ListOrganisationsParams) {
  return useQuery({
    queryKey: organisationsKeys.list(params),
    queryFn: () => organisationsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useOrganisationsForSelect() {
  return useQuery({
    queryKey: organisationsKeys.list({ pageSize: 200, actif: true }),
    queryFn: () => organisationsApi.list({ pageSize: 200, actif: true }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useOrganisation(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? organisationsKeys.detail(id) : ['organisations', 'detail', 'undefined'],
    queryFn: () => organisationsApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateOrganisation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, force }: { input: CreateOrganisationInput; force?: boolean }) =>
      organisationsApi.create(input, force),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: organisationsKeys.all });
    },
  });
}

export function useUpdateOrganisation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateOrganisationInput }) =>
      organisationsApi.update(id, patch),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: organisationsKeys.all });
      qc.invalidateQueries({ queryKey: organisationsKeys.detail(vars.id) });
    },
  });
}

export function useDeactivateOrganisation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => organisationsApi.deactivate(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: organisationsKeys.all });
      qc.invalidateQueries({ queryKey: organisationsKeys.detail(id) });
    },
  });
}
