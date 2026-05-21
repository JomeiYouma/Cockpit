import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormField } from '@/components/ui/FormField';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useMe } from '@/hooks/useAuth';
import {
  useAddCustomField,
  useDeleteCustomField,
  useEntitySchema,
  useSchemaEntities,
  useUpdateCustomField,
  useUpdateOverrides,
} from '@/hooks/useSchema';
import type {
  CustomField,
  CustomFieldType,
  EntityType,
  FieldOverride,
  ResolvedField,
} from '@/api/schema';
import { toast } from '@/lib/toast';

const TYPE_LABELS: Record<string, string> = {
  text: 'Texte court',
  textarea: 'Texte long',
  number: 'Nombre',
  date: 'Date',
  datetime: 'Date/heure',
  boolean: 'Booléen',
  email: 'Email',
  url: 'URL',
  tel: 'Téléphone',
  select: 'Liste de choix',
  ref: 'Référence',
};

export function AdminSchemaPage() {
  const { data: meData, isLoading: meLoading } = useMe();
  const entitiesQuery = useSchemaEntities();
  const [entity, setEntity] = useState<EntityType | null>(null);

  useEffect(() => {
    if (!entity && entitiesQuery.data?.entities?.[0]) {
      setEntity(entitiesQuery.data.entities[0].key);
    }
  }, [entity, entitiesQuery.data]);

  if (meLoading) return <FullScreenLoading />;
  if (meData?.user?.role !== 'admin') return <Navigate to="/" replace />;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Configuration des champs</h1>
        <p className="text-sm text-ink-500">
          Renomme, masque, réordonne les champs natifs et ajoute des champs personnalisés par
          entité — à la manière d'Airtable.
        </p>
      </div>

      <Card className="border-ink-200 bg-ink-50/50">
        <div className="flex items-start gap-3">
          <Settings2 className="mt-0.5 h-5 w-5 text-ink-500" />
          <div className="text-sm text-ink-700">
            <strong>Note.</strong> Les champs natifs sont fixés en base de données : tu peux
            changer leur label/visibilité/ordre/obligation, mais pas leur type ni les supprimer.
            Les champs personnalisés sont stockés en JSONB et peuvent être ajoutés / modifiés /
            supprimés librement.
          </div>
        </div>
      </Card>

      <FormField label="Entité">
        <Select
          value={entity ?? ''}
          onChange={(e) => setEntity(e.target.value as EntityType)}
          disabled={entitiesQuery.isLoading}
        >
          {entitiesQuery.data?.entities.map((e) => (
            <option key={e.key} value={e.key}>
              {e.label}
            </option>
          ))}
        </Select>
      </FormField>

      {entity ? <SchemaEditor entity={entity} /> : null}
    </div>
  );
}

function SchemaEditor({ entity }: { entity: EntityType }) {
  const schemaQuery = useEntitySchema(entity);
  const updateOverrides = useUpdateOverrides(entity);
  const deleteCustom = useDeleteCustomField(entity);
  const [editingNative, setEditingNative] = useState<ResolvedField | null>(null);
  const [editingCustom, setEditingCustom] = useState<CustomField | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CustomField | null>(null);

  const schema = schemaQuery.data?.schema;
  const fields = useMemo(() => schema?.fields ?? [], [schema]);
  const overrides = schema?.fieldOverrides ?? {};

  const saveOverride = async (key: string, patch: FieldOverride) => {
    const next = { ...overrides, [key]: { ...overrides[key], ...patch } };
    Object.keys(next[key] ?? {}).forEach((k) => {
      if (next[key]![k as keyof FieldOverride] === undefined) {
        delete next[key]![k as keyof FieldOverride];
      }
    });
    if (next[key] && Object.keys(next[key]!).length === 0) delete next[key];
    try {
      await updateOverrides.mutateAsync(next);
    } catch (err) {
      toast.error('Échec sauvegarde', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const toggleVisible = (f: ResolvedField) => saveOverride(f.key, { visible: !f.visible });

  const move = async (f: ResolvedField, dir: -1 | 1) => {
    const idx = fields.findIndex((x) => x.key === f.key);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= fields.length) return;
    const swap = fields[swapIdx]!;
    // Ne réordonne que les natifs via overrides (pour custom on patch leur ordre direct
    // dans une vraie implémentation drag&drop ; ici on garde simple).
    if (f.source === 'native' && swap.source === 'native') {
      const next = {
        ...overrides,
        [f.key]: { ...overrides[f.key], ordre: swap.ordre },
        [swap.key]: { ...overrides[swap.key], ordre: f.ordre },
      };
      try {
        await updateOverrides.mutateAsync(next);
      } catch (err) {
        toast.error('Échec réordre', err instanceof Error ? err.message : 'Erreur');
      }
    }
  };

  const handleDeleteCustom = async () => {
    if (!confirmDelete) return;
    try {
      await deleteCustom.mutateAsync(confirmDelete.idField);
      toast.success('Champ supprimé');
      setConfirmDelete(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  if (schemaQuery.isLoading) {
    return <div className="text-sm text-ink-500">Chargement du schéma…</div>;
  }
  if (!schema) return null;

  return (
    <>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-900">
            {fields.length} champ{fields.length > 1 ? 's' : ''}
          </h2>
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
            Ajouter un champ
          </Button>
        </div>

        <div className="divide-y divide-ink-100 border border-ink-200 rounded-md">
          {fields.map((f, idx) => (
            <FieldRow
              key={`${f.source}-${f.key}`}
              field={f}
              isFirst={idx === 0}
              isLast={idx === fields.length - 1}
              onMoveUp={() => move(f, -1)}
              onMoveDown={() => move(f, 1)}
              onToggleVisible={() => toggleVisible(f)}
              onEdit={() => {
                if (f.source === 'native') setEditingNative(f);
                else {
                  const cf = schema.customFields.find((c) => c.fieldKey === f.key);
                  if (cf) setEditingCustom(cf);
                }
              }}
              onDelete={
                f.source === 'custom'
                  ? () => {
                      const cf = schema.customFields.find((c) => c.fieldKey === f.key);
                      if (cf) setConfirmDelete(cf);
                    }
                  : undefined
              }
            />
          ))}
        </div>
      </Card>

      <EditNativeFieldModal
        field={editingNative}
        override={editingNative ? overrides[editingNative.key] : undefined}
        onClose={() => setEditingNative(null)}
        onSave={async (patch) => {
          if (!editingNative) return;
          await saveOverride(editingNative.key, patch);
          setEditingNative(null);
        }}
      />

      <EditCustomFieldModal
        entity={entity}
        field={editingCustom}
        onClose={() => setEditingCustom(null)}
      />

      <AddCustomFieldModal
        entity={entity}
        open={adding}
        onClose={() => setAdding(false)}
      />

      <ConfirmDialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDeleteCustom}
        title={`Supprimer "${confirmDelete?.label}" ?`}
        description="Les valeurs déjà saisies pour ce champ resteront stockées en base mais ne seront plus affichées."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteCustom.isPending}
      />
    </>
  );
}

function FieldRow({
  field,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onToggleVisible,
  onEdit,
  onDelete,
}: {
  field: ResolvedField;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisible: () => void;
  onEdit: () => void;
  onDelete?: () => void;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <div className="flex flex-col">
        <button
          onClick={onMoveUp}
          disabled={isFirst}
          className="rounded p-0.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30"
          title="Monter"
        >
          <ArrowUp className="h-3 w-3" />
        </button>
        <button
          onClick={onMoveDown}
          disabled={isLast}
          className="rounded p-0.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30"
          title="Descendre"
        >
          <ArrowDown className="h-3 w-3" />
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-medium ${field.visible ? 'text-ink-900' : 'text-ink-400 line-through'}`}>
            {field.label}
          </span>
          {field.required ? <Badge tone="danger">requis</Badge> : null}
          {field.source === 'custom' ? <Badge tone="info">custom</Badge> : null}
          {!field.editable ? <Badge tone="neutral">système</Badge> : null}
        </div>
        <div className="text-xs text-ink-500">
          <code className="font-mono">{field.key}</code> · {TYPE_LABELS[field.type] ?? field.type}
        </div>
      </div>
      <button
        onClick={onToggleVisible}
        className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
        title={field.visible ? 'Masquer' : 'Afficher'}
      >
        {field.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <button
        onClick={onEdit}
        className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
        title="Éditer"
      >
        <Pencil className="h-4 w-4" />
      </button>
      {onDelete ? (
        <button
          onClick={onDelete}
          className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600"
          title="Supprimer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

function EditNativeFieldModal({
  field,
  override,
  onClose,
  onSave,
}: {
  field: ResolvedField | null;
  override?: FieldOverride;
  onClose: () => void;
  onSave: (patch: FieldOverride) => Promise<void>;
}) {
  const [label, setLabel] = useState(field?.label ?? '');
  const [required, setRequired] = useState(field?.required ?? false);

  useEffect(() => {
    if (field) {
      setLabel(field.label);
      setRequired(field.required);
    }
  }, [field]);

  if (!field) return null;

  const nativeDefault = field.label; // après reset
  const handleReset = async () => {
    await onSave({ label: undefined, required: undefined });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Éditer "${field.label}"`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={handleReset} disabled={!override}>
            Réinitialiser
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            onClick={async () => {
              await onSave({
                label: label && label !== nativeDefault ? label : undefined,
                required,
              });
            }}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Clé technique" hint="Non modifiable (lié à la colonne DB)">
          <Input value={field.key} disabled />
        </FormField>
        <FormField label="Type" hint="Non modifiable">
          <Input value={TYPE_LABELS[field.type] ?? field.type} disabled />
        </FormField>
        <FormField label="Label affiché">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} />
        </FormField>
        {field.editable ? (
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
            Obligatoire à la saisie
          </label>
        ) : null}
      </div>
    </Modal>
  );
}

function AddCustomFieldModal({
  entity,
  open,
  onClose,
}: {
  entity: EntityType;
  open: boolean;
  onClose: () => void;
}) {
  const add = useAddCustomField(entity);
  const [fieldKey, setFieldKey] = useState('');
  const [label, setLabel] = useState('');
  const [typeField, setTypeField] = useState<CustomFieldType>('text');
  const [required, setRequired] = useState(false);
  const [optionsRaw, setOptionsRaw] = useState('');

  useEffect(() => {
    if (!open) {
      setFieldKey('');
      setLabel('');
      setTypeField('text');
      setRequired(false);
      setOptionsRaw('');
    }
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    if (!fieldKey || !label) {
      toast.error('Clé et label requis');
      return;
    }
    try {
      await add.mutateAsync({
        fieldKey,
        label,
        typeField,
        required,
        options:
          typeField === 'select' && optionsRaw.trim()
            ? { values: optionsRaw.split(',').map((s) => s.trim()).filter(Boolean) }
            : undefined,
      });
      toast.success('Champ ajouté');
      onClose();
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau champ personnalisé"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} loading={add.isPending}>
            Ajouter
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField
          label="Clé technique"
          hint="En camelCase, commence par une minuscule. Ex: dateProchainRdv"
        >
          <Input
            value={fieldKey}
            onChange={(e) => setFieldKey(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
            placeholder="dateProchainRdv"
          />
        </FormField>
        <FormField label="Label affiché">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Date prochain RDV" />
        </FormField>
        <FormField label="Type">
          <Select value={typeField} onChange={(e) => setTypeField(e.target.value as CustomFieldType)}>
            <option value="text">Texte court</option>
            <option value="textarea">Texte long</option>
            <option value="number">Nombre</option>
            <option value="date">Date</option>
            <option value="boolean">Booléen (oui/non)</option>
            <option value="select">Liste de choix</option>
          </Select>
        </FormField>
        {typeField === 'select' ? (
          <FormField label="Valeurs possibles" hint="Séparées par des virgules">
            <Input
              value={optionsRaw}
              onChange={(e) => setOptionsRaw(e.target.value)}
              placeholder="option1, option2, option3"
            />
          </FormField>
        ) : null}
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
          Obligatoire à la saisie
        </label>
      </div>
    </Modal>
  );
}

function EditCustomFieldModal({
  entity,
  field,
  onClose,
}: {
  entity: EntityType;
  field: CustomField | null;
  onClose: () => void;
}) {
  const update = useUpdateCustomField(entity);
  const [label, setLabel] = useState(field?.label ?? '');
  const [required, setRequired] = useState(field?.required ?? false);
  const [optionsRaw, setOptionsRaw] = useState(field?.options?.values?.join(', ') ?? '');

  useEffect(() => {
    if (field) {
      setLabel(field.label);
      setRequired(field.required);
      setOptionsRaw(field.options?.values?.join(', ') ?? '');
    }
  }, [field]);

  if (!field) return null;

  const submit = async () => {
    try {
      await update.mutateAsync({
        id: field.idField,
        patch: {
          label,
          required,
          options:
            field.typeField === 'select'
              ? { values: optionsRaw.split(',').map((s) => s.trim()).filter(Boolean) }
              : undefined,
        },
      });
      toast.success('Champ mis à jour');
      onClose();
    } catch (err) {
      toast.error('MAJ impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Éditer "${field.label}"`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} loading={update.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Clé technique" hint="Non modifiable">
          <Input value={field.fieldKey} disabled />
        </FormField>
        <FormField label="Type" hint="Non modifiable">
          <Input value={TYPE_LABELS[field.typeField] ?? field.typeField} disabled />
        </FormField>
        <FormField label="Label affiché">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} />
        </FormField>
        {field.typeField === 'select' ? (
          <FormField label="Valeurs possibles" hint="Séparées par des virgules">
            <Input value={optionsRaw} onChange={(e) => setOptionsRaw(e.target.value)} />
          </FormField>
        ) : null}
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
          Obligatoire à la saisie
        </label>
      </div>
    </Modal>
  );
}
