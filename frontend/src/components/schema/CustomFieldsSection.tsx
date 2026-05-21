import { useEffect, useState } from 'react';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { useEntitySchema } from '@/hooks/useSchema';
import type { CustomField, EntityType } from '@/api/schema';

interface Props {
  entity: EntityType;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}

/**
 * Affiche les champs personnalisés définis dans `/admin/schema` pour l'entité
 * donnée. La valeur est un objet plat { fieldKey: valeur } passé via `value` /
 * `onChange` (à intégrer dans le form parent).
 */
export function CustomFieldsSection({ entity, value, onChange }: Props) {
  const schemaQuery = useEntitySchema(entity);
  const customFields = schemaQuery.data?.schema.customFields ?? [];

  if (customFields.length === 0) return null;

  return (
    <section className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
        Champs personnalisés
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {customFields.map((f) => (
          <CustomFieldInput
            key={f.idField}
            field={f}
            value={value[f.fieldKey]}
            onChange={(v) => onChange({ ...value, [f.fieldKey]: v })}
          />
        ))}
      </div>
    </section>
  );
}

function CustomFieldInput({
  field,
  value,
  onChange,
}: {
  field: CustomField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const [local, setLocal] = useState<string>(() => stringify(value));

  useEffect(() => {
    setLocal(stringify(value));
  }, [value]);

  const commit = (next: string) => {
    setLocal(next);
    if (field.typeField === 'number') {
      onChange(next === '' ? null : Number(next));
    } else if (field.typeField === 'boolean') {
      onChange(next === 'true');
    } else {
      onChange(next === '' ? null : next);
    }
  };

  return (
    <FormField label={field.label} required={field.required}>
      {field.typeField === 'textarea' ? (
        <Textarea
          rows={3}
          value={local}
          onChange={(e) => commit(e.target.value)}
        />
      ) : field.typeField === 'boolean' ? (
        <Select value={local || 'false'} onChange={(e) => commit(e.target.value)}>
          <option value="false">Non</option>
          <option value="true">Oui</option>
        </Select>
      ) : field.typeField === 'select' ? (
        <Select value={local} onChange={(e) => commit(e.target.value)}>
          <option value="">— Non défini —</option>
          {field.options?.values?.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
      ) : (
        <Input
          type={field.typeField === 'date' ? 'date' : field.typeField === 'number' ? 'number' : 'text'}
          value={local}
          onChange={(e) => commit(e.target.value)}
        />
      )}
    </FormField>
  );
}

function stringify(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return String(v);
}

/**
 * Lecture seule : affiche les valeurs custom pour une fiche détail.
 */
export function CustomFieldsDisplay({
  entity,
  data,
}: {
  entity: EntityType;
  data: Record<string, unknown> | null | undefined;
}) {
  const schemaQuery = useEntitySchema(entity);
  const customFields = schemaQuery.data?.schema.customFields ?? [];
  if (customFields.length === 0) return null;

  const hasAny = customFields.some((f) => {
    const v = data?.[f.fieldKey];
    return v !== undefined && v !== null && v !== '';
  });
  if (!hasAny) return null;

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-ink-900">Champs personnalisés</h3>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {customFields.map((f) => {
          const v = data?.[f.fieldKey];
          if (v === undefined || v === null || v === '') return null;
          return (
            <div key={f.idField} className="text-sm">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">
                {f.label}
              </dt>
              <dd className="text-ink-700">{renderValue(f, v)}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function renderValue(field: CustomField, v: unknown): string {
  if (field.typeField === 'boolean') return v ? 'Oui' : 'Non';
  if (field.typeField === 'date' && typeof v === 'string') {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('fr-FR');
  }
  return String(v);
}
