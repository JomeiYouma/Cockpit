import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { ChecklistEditor } from '@/components/ui/ChecklistEditor';
import { ContactPicker } from '@/components/contacts/ContactPicker';
import {
  STATUT_LABEL,
  STATUT_VALUES,
  TYPE_TACHE_LABEL,
  TYPE_TACHE_VALUES,
} from './TacheStatutBadge';
import { PRIORITE_LABEL, PRIORITE_VALUES } from '@/components/projets/PrioriteBadge';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { useUsersList } from '@/hooks/useUsers';
import type { Tache } from '@/types/api';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ')
  .or(z.literal(''))
  .optional();

const formSchema = z.object({
  titreTache: z.string().trim().min(1, 'Obligatoire').max(300),
  typeTache: z.enum(TYPE_TACHE_VALUES as [string, ...string[]]),
  statutTache: z.string().optional(),
  priorite: z.string().optional(),
  description: optString(20_000),
  checklist: optString(50_000),
  dateEcheance: optDate,
  recurrence: z.string().optional(),
  contactAssocie: z.string().optional(),
  organisationAssociee: z.string().optional(),
  projetAssocie: z.string().optional(),
  responsable: z.string().optional(),
  commentaireCloture: optString(5000),
});

export type TacheFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface TacheFormProps {
  initial?: Tache;
  defaultContext?: {
    contactAssocie?: number;
    organisationAssociee?: number;
    projetAssocie?: number;
  };
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function TacheForm({
  initial,
  defaultContext,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: TacheFormProps) {
  const orgsQuery = useOrganisationsForSelect();
  const projetsQuery = useProjetsForSelect();
  const usersQuery = useUsersList();

  const form = useForm<TacheFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      titreTache: initial?.titreTache ?? '',
      typeTache: initial?.typeTache ?? 'autre',
      statutTache: initial?.statutTache ?? 'a_faire',
      priorite: initial?.priorite ?? '',
      description: initial?.description ?? '',
      checklist: initial?.checklist ?? '',
      dateEcheance: initial?.dateEcheance ?? '',
      recurrence: initial?.recurrence ?? '',
      contactAssocie:
        initial?.contactAssocie?.toString() ??
        defaultContext?.contactAssocie?.toString() ??
        '',
      organisationAssociee:
        initial?.organisationAssociee?.toString() ??
        defaultContext?.organisationAssociee?.toString() ??
        '',
      projetAssocie:
        initial?.projetAssocie?.toString() ??
        defaultContext?.projetAssocie?.toString() ??
        '',
      responsable: initial?.responsable?.toString() ?? '',
      commentaireCloture: initial?.commentaireCloture ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    for (const key of [
      'contactAssocie',
      'organisationAssociee',
      'projetAssocie',
      'responsable',
    ]) {
      if (cleaned[key]) cleaned[key] = Number(cleaned[key]);
    }
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;
  const isClosing =
    form.watch('statutTache') === 'fait' || form.watch('statutTache') === 'annule';

  return (
    <form onSubmit={submit} className="space-y-6">
      <FormField
        label="Titre de la tâche"
        htmlFor="titreTache"
        required
        error={errors.titreTache?.message}
      >
        <Input
          id="titreTache"
          {...form.register('titreTache')}
          invalid={!!errors.titreTache}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-3">
        <FormField
          label="Type"
          htmlFor="typeTache"
          required
          error={errors.typeTache?.message}
        >
          <Select id="typeTache" {...form.register('typeTache')}>
            {TYPE_TACHE_VALUES.map((t) => (
              <option key={t} value={t}>
                {TYPE_TACHE_LABEL[t]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Statut" htmlFor="statutTache">
          <Select id="statutTache" {...form.register('statutTache')}>
            {STATUT_VALUES.map((s) => (
              <option key={s} value={s}>
                {STATUT_LABEL[s]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Priorité" htmlFor="priorite">
          <Select id="priorite" {...form.register('priorite')}>
            <option value="">— Non définie —</option>
            {PRIORITE_VALUES.map((p) => (
              <option key={p} value={p}>
                {PRIORITE_LABEL[p]}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField label="Description (markdown)" htmlFor="description">
        <Textarea
          id="description"
          rows={4}
          placeholder="Contexte, notes libres en markdown"
          {...form.register('description')}
        />
      </FormField>

      <FormField
        label="Sous-tâches"
        hint="Enter pour nouvelle ligne · Tab pour indenter · Shift+Tab pour désindenter"
      >
        <ChecklistEditor
          value={form.watch('checklist') ?? ''}
          onChange={(md) => form.setValue('checklist', md, { shouldDirty: true })}
          placeholder="Découpe la tâche en sous-étapes cochables."
        />
      </FormField>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Rattachement
        </h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Contact">
            <Controller
              control={form.control}
              name="contactAssocie"
              render={({ field }) => (
                <ContactPicker
                  value={field.value ? Number(field.value) : undefined}
                  onChange={(id) => field.onChange(id !== undefined ? String(id) : '')}
                  noAutoFocus
                />
              )}
            />
          </FormField>
          <FormField label="Organisation" htmlFor="organisationAssociee">
            <Select
              id="organisationAssociee"
              {...form.register('organisationAssociee')}
              disabled={orgsQuery.isLoading}
            >
              <option value="">— Aucune —</option>
              {orgsQuery.data?.items.map((o) => (
                <option key={o.idOrganisation} value={o.idOrganisation}>
                  {o.nomOrganisation}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Projet" htmlFor="projetAssocie">
            <Select
              id="projetAssocie"
              {...form.register('projetAssocie')}
              disabled={projetsQuery.isLoading}
            >
              <option value="">— Aucun —</option>
              {projetsQuery.data?.items.map((p) => (
                <option key={p.idProjet} value={p.idProjet}>
                  {p.nomProjet}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Responsable" htmlFor="responsable">
          <Select
            id="responsable"
            {...form.register('responsable')}
            disabled={usersQuery.isLoading}
          >
            <option value="">— Non assigné —</option>
            {usersQuery.data?.users
              .filter((u) => u.actif)
              .map((u) => (
                <option key={u.idUser} value={u.idUser}>
                  {u.nomComplet}
                </option>
              ))}
          </Select>
        </FormField>
        <FormField
          label="Échéance"
          htmlFor="dateEcheance"
          error={errors.dateEcheance?.message}
        >
          <Input
            id="dateEcheance"
            type="date"
            {...form.register('dateEcheance')}
            invalid={!!errors.dateEcheance}
          />
        </FormField>
      </div>

      <FormField
        label="Récurrence"
        htmlFor="recurrence"
        hint="À la clôture, la prochaine occurrence est créée automatiquement."
      >
        <Select id="recurrence" {...form.register('recurrence')}>
          <option value="">Pas de récurrence</option>
          <option value="quotidienne">Quotidienne</option>
          <option value="hebdomadaire">Hebdomadaire</option>
          <option value="mensuelle">Mensuelle</option>
        </Select>
      </FormField>

      {isClosing ? (
        <FormField
          label="Commentaire de clôture"
          htmlFor="commentaireCloture"
          hint="Optionnel — ce qui a été fait, ou la raison de l'annulation"
        >
          <Textarea
            id="commentaireCloture"
            rows={3}
            {...form.register('commentaireCloture')}
          />
        </FormField>
      ) : null}

      <div className="flex justify-end gap-2 border-t border-ink-200 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
          Annuler
        </Button>
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
