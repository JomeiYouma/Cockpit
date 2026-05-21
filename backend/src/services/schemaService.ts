import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';
import {
  ENTITY_TYPES,
  NATIVE_FIELDS,
  type EntityType,
  type FieldType,
  type NativeField,
} from '../schema/nativeFields';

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
  typeField: FieldType;
  options: { values?: string[] } | null;
  required: boolean;
  ordre: number;
  dateCreation: string;
}

export interface ResolvedField {
  key: string;
  label: string;
  type: FieldType;
  source: 'native' | 'custom';
  required: boolean;
  visible: boolean;
  editable: boolean;
  ordre: number;
  options?: readonly string[];
  refTo?: NativeField['refTo'];
}

export interface EntitySchema {
  entityType: EntityType;
  fields: ResolvedField[];
  customFields: CustomField[];
  fieldOverrides: Record<string, FieldOverride>;
}

function isValidEntity(t: string): t is EntityType {
  return (ENTITY_TYPES as readonly string[]).includes(t);
}

async function getOverrides(entity: EntityType): Promise<Record<string, FieldOverride>> {
  const res = await pool.query<{ field_overrides: Record<string, FieldOverride> }>(
    `SELECT field_overrides FROM entity_schemas WHERE entity_type = $1`,
    [entity],
  );
  return res.rows[0]?.field_overrides ?? {};
}

async function getCustomFields(entity: EntityType): Promise<CustomField[]> {
  const res = await pool.query(
    `SELECT id_field, entity_type, field_key, label, type_field, options,
            required, ordre, date_creation
       FROM custom_fields
      WHERE entity_type = $1
      ORDER BY ordre ASC, id_field ASC`,
    [entity],
  );
  return rowsToCamel<CustomField>(res.rows);
}

function mergeNative(field: NativeField, override?: FieldOverride): ResolvedField {
  return {
    key: field.key,
    label: override?.label ?? field.label,
    type: field.type,
    source: 'native',
    required: override?.required ?? field.required ?? false,
    visible: override?.visible ?? true,
    editable: field.editable !== false,
    ordre: override?.ordre ?? field.ordre,
    options: field.options,
    refTo: field.refTo,
  };
}

function customToResolved(cf: CustomField): ResolvedField {
  return {
    key: cf.fieldKey,
    label: cf.label,
    type: cf.typeField,
    source: 'custom',
    required: cf.required,
    visible: true,
    editable: true,
    ordre: cf.ordre,
    options: cf.options?.values,
  };
}

export const schemaService = {
  isValidEntity,
  ENTITY_TYPES,

  async getSchema(entity: EntityType): Promise<EntitySchema> {
    const [overrides, customFields] = await Promise.all([
      getOverrides(entity),
      getCustomFields(entity),
    ]);

    const native = NATIVE_FIELDS[entity].map((f) => mergeNative(f, overrides[f.key]));
    const customResolved = customFields.map(customToResolved);
    const fields = [...native, ...customResolved].sort((a, b) => a.ordre - b.ordre);

    return { entityType: entity, fields, customFields, fieldOverrides: overrides };
  },

  async updateOverrides(entity: EntityType, overrides: Record<string, FieldOverride>): Promise<void> {
    await pool.query(
      `INSERT INTO entity_schemas (entity_type, field_overrides, date_maj)
         VALUES ($1, $2::jsonb, now())
       ON CONFLICT (entity_type)
       DO UPDATE SET field_overrides = $2::jsonb, date_maj = now()`,
      [entity, JSON.stringify(overrides)],
    );
  },

  async addCustomField(
    entity: EntityType,
    input: {
      fieldKey: string;
      label: string;
      typeField: FieldType;
      options?: { values?: string[] };
      required?: boolean;
      ordre?: number;
    },
  ): Promise<CustomField> {
    const res = await pool.query(
      `INSERT INTO custom_fields
         (entity_type, field_key, label, type_field, options, required, ordre)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
       RETURNING id_field, entity_type, field_key, label, type_field, options,
                 required, ordre, date_creation`,
      [
        entity,
        input.fieldKey,
        input.label,
        input.typeField,
        input.options ? JSON.stringify(input.options) : null,
        input.required ?? false,
        input.ordre ?? 100,
      ],
    );
    return rowsToCamel<CustomField>(res.rows)[0]!;
  },

  async updateCustomField(
    id: number,
    patch: { label?: string; required?: boolean; ordre?: number; options?: { values?: string[] } },
  ): Promise<CustomField | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (patch.label !== undefined) {
      params.push(patch.label);
      sets.push(`label = $${params.length}`);
    }
    if (patch.required !== undefined) {
      params.push(patch.required);
      sets.push(`required = $${params.length}`);
    }
    if (patch.ordre !== undefined) {
      params.push(patch.ordre);
      sets.push(`ordre = $${params.length}`);
    }
    if (patch.options !== undefined) {
      params.push(JSON.stringify(patch.options));
      sets.push(`options = $${params.length}::jsonb`);
    }
    if (sets.length === 0) return null;
    params.push(id);
    const res = await pool.query(
      `UPDATE custom_fields SET ${sets.join(', ')}
         WHERE id_field = $${params.length}
       RETURNING id_field, entity_type, field_key, label, type_field, options,
                 required, ordre, date_creation`,
      params,
    );
    return rowsToCamel<CustomField>(res.rows)[0] ?? null;
  },

  async deleteCustomField(id: number): Promise<boolean> {
    const res = await pool.query(`DELETE FROM custom_fields WHERE id_field = $1`, [id]);
    return (res.rowCount ?? 0) > 0;
  },

  /**
   * Filtre l'objet customData reçu d'un client pour ne garder que les clés
   * définies dans `custom_fields` pour cette entité — protège contre les
   * injections arbitraires dans le JSONB.
   */
  async sanitizeCustomData(
    entity: EntityType,
    input: Record<string, unknown> | null | undefined,
  ): Promise<Record<string, unknown>> {
    if (!input || typeof input !== 'object') return {};
    const allowedKeys = new Set(
      (await getCustomFields(entity)).map((c) => c.fieldKey),
    );
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      if (allowedKeys.has(k)) out[k] = v;
    }
    return out;
  },
};
