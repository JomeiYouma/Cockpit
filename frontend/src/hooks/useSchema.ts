import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  schemaApi,
  type CreateCustomFieldInput,
  type CustomField,
  type EntityType,
  type FieldOverride,
} from '@/api/schema';

export const schemaKeys = {
  entities: ['schema', 'entities'] as const,
  schema: (entity: EntityType) => ['schema', entity] as const,
};

export function useSchemaEntities() {
  return useQuery({
    queryKey: schemaKeys.entities,
    queryFn: schemaApi.listEntities,
    staleTime: Infinity,
  });
}

export function useEntitySchema(entity: EntityType | null | undefined) {
  return useQuery({
    queryKey: entity ? schemaKeys.schema(entity) : ['schema', 'noop'],
    queryFn: () => schemaApi.get(entity!),
    enabled: !!entity,
    staleTime: 60_000,
  });
}

export function useUpdateOverrides(entity: EntityType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (overrides: Record<string, FieldOverride>) =>
      schemaApi.updateOverrides(entity, overrides),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: schemaKeys.schema(entity) });
    },
  });
}

export function useAddCustomField(entity: EntityType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCustomFieldInput) => schemaApi.addCustomField(entity, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: schemaKeys.schema(entity) });
    },
  });
}

export function useUpdateCustomField(entity: EntityType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: number;
      patch: Partial<Pick<CustomField, 'label' | 'required' | 'ordre'> & {
        options?: { values?: string[] };
      }>;
    }) => schemaApi.updateCustomField(entity, id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: schemaKeys.schema(entity) });
    },
  });
}

export function useDeleteCustomField(entity: EntityType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => schemaApi.deleteCustomField(entity, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: schemaKeys.schema(entity) });
    },
  });
}
