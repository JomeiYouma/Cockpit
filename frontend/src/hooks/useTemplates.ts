import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  templatesApi,
  type CreateTemplateInput,
  type ListTemplatesParams,
  type RenderTemplateInput,
  type UpdateTemplateInput,
} from '@/api/templates';

export const templatesKeys = {
  all: ['templates'] as const,
  list: (params?: ListTemplatesParams) => ['templates', 'list', params] as const,
  detail: (id: number) => ['templates', 'detail', id] as const,
  render: (id: number, input: RenderTemplateInput) =>
    ['templates', 'render', id, input] as const,
};

export function useTemplatesList(params?: ListTemplatesParams) {
  return useQuery({
    queryKey: templatesKeys.list(params),
    queryFn: () => templatesApi.list(params),
    placeholderData: (p) => p,
  });
}

export function useTemplatesForSelect() {
  return useQuery({
    queryKey: templatesKeys.list({ pageSize: 200, actif: true }),
    queryFn: () => templatesApi.list({ pageSize: 200, actif: true }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useTemplate(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? templatesKeys.detail(id) : ['templates', 'detail', 'undef'],
    queryFn: () => templatesApi.getById(id!),
    enabled: id != null,
  });
}

export function useTemplateRender(id: number | null | undefined, input: RenderTemplateInput) {
  return useQuery({
    queryKey: id ? templatesKeys.render(id, input) : ['templates', 'render', 'undef'],
    queryFn: () => templatesApi.render(id!, input),
    enabled: id != null && input.contactId != null,
    staleTime: 30_000,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTemplateInput) => templatesApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: templatesKeys.all }),
  });
}

export function useUpdateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateTemplateInput }) =>
      templatesApi.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: templatesKeys.all }),
  });
}

export function useDeactivateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => templatesApi.deactivate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: templatesKeys.all }),
  });
}
