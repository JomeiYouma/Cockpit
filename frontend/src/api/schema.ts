import { apiDelete, apiGet, apiPatch, apiPost, api } from './client';

export type EntityType =
  | 'contacts'
  | 'organisations'
  | 'projets'
  | 'interactions'
  | 'actions'
  | 'evenements';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'email'
  | 'url'
  | 'tel'
  | 'select'
  | 'ref';

export type CustomFieldType = 'text' | 'textarea' | 'number' | 'date' | 'boolean' | 'select';

export interface ResolvedField {
  key: string;
  label: string;
  type: FieldType;
  source: 'native' | 'custom';
  required: boolean;
  visible: boolean;
  editable: boolean;
  ordre: number;
  options?: string[];
  refTo?: 'users' | 'contacts' | 'organisations' | 'projets' | 'evenements';
}

export interface FieldOverride {
  label?: string;
  visible?: boolean;
  required?: boolean;
  ordre?: number;
}

export interface CustomField {
  idField: number;
  entityType: EntityType;
  fieldKey: string;
  label: string;
  typeField: CustomFieldType;
  options: { values?: string[] } | null;
  required: boolean;
  ordre: number;
  dateCreation: string;
}

export interface EntitySchema {
  entityType: EntityType;
  fields: ResolvedField[];
  customFields: CustomField[];
  fieldOverrides: Record<string, FieldOverride>;
}

export interface CreateCustomFieldInput {
  fieldKey: string;
  label: string;
  typeField: CustomFieldType;
  options?: { values?: string[] };
  required?: boolean;
  ordre?: number;
}

export const schemaApi = {
  listEntities: () =>
    apiGet<{ entities: { key: EntityType; label: string }[] }>('/api/admin/schema/entities'),

  get: (entity: EntityType) =>
    apiGet<{ schema: EntitySchema }>(`/api/admin/schema/${entity}`),

  updateOverrides: (entity: EntityType, overrides: Record<string, FieldOverride>) =>
    api<{ schema: EntitySchema }>(`/api/admin/schema/${entity}/overrides`, {
      method: 'PUT',
      body: { overrides },
    }),

  addCustomField: (entity: EntityType, input: CreateCustomFieldInput) =>
    apiPost<{ customField: CustomField }>(`/api/admin/schema/${entity}/custom-fields`, input),

  updateCustomField: (
    entity: EntityType,
    id: number,
    patch: Partial<Pick<CustomField, 'label' | 'required' | 'ordre'> & { options?: { values?: string[] } }>,
  ) =>
    apiPatch<{ customField: CustomField }>(
      `/api/admin/schema/${entity}/custom-fields/${id}`,
      patch,
    ),

  deleteCustomField: (entity: EntityType, id: number) =>
    apiDelete<void>(`/api/admin/schema/${entity}/custom-fields/${id}`),
};
