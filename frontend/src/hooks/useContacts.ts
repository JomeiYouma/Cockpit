import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  contactsApi,
  type CreateContactInput,
  type ListContactsParams,
  type UpdateContactInput,
} from '@/api/contacts';

export const contactsKeys = {
  all: ['contacts'] as const,
  list: (params?: ListContactsParams) => ['contacts', 'list', params] as const,
  detail: (id: number) => ['contacts', 'detail', id] as const,
};

export function useContactsList(params?: ListContactsParams) {
  return useQuery({
    queryKey: contactsKeys.list(params),
    queryFn: () => contactsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useContact(id: number | undefined) {
  return useQuery({
    queryKey: id ? contactsKeys.detail(id) : ['contacts', 'detail', 'undefined'],
    queryFn: () => contactsApi.getById(id!),
    enabled: id !== undefined,
  });
}

export function useCreateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, force }: { input: CreateContactInput; force?: boolean }) =>
      contactsApi.create(input, force),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: contactsKeys.all });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useUpdateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateContactInput }) =>
      contactsApi.update(id, patch),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: contactsKeys.all });
      qc.invalidateQueries({ queryKey: contactsKeys.detail(vars.id) });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}

export function useDeactivateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => contactsApi.deactivate(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: contactsKeys.all });
      qc.invalidateQueries({ queryKey: contactsKeys.detail(id) });
      qc.invalidateQueries({ queryKey: ['vues'] });
    },
  });
}
