import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { TYPE_LABEL, TYPE_VALUES } from './OrganisationTypeBadge';
import { useUsersList } from '@/hooks/useUsers';
import type { Organisation, TypeOrganisation } from '@/types/api';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const formSchema = z.object({
  nomOrganisation: z.string().trim().min(1, 'Obligatoire').max(300),
  typeOrganisation: z.string().optional(),
  siteWeb: z
    .string()
    .trim()
    .max(500)
    .url('URL invalide')
    .or(z.literal(''))
    .optional(),
  territoire: optString(200),
  ville: optString(200),
  pays: optString(100),
  description: optString(5000),
  statutRelation: optString(100),
  referentInterne: z.string().optional(),
  potentielCollaboration: optString(2000),
  notes: optString(10_000),
});

export type OrganisationFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface OrganisationFormProps {
  initial?: Organisation;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function OrganisationForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: OrganisationFormProps) {
  const usersQuery = useUsersList();

  const form = useForm<OrganisationFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nomOrganisation: initial?.nomOrganisation ?? '',
      typeOrganisation: initial?.typeOrganisation ?? '',
      siteWeb: initial?.siteWeb ?? '',
      territoire: initial?.territoire ?? '',
      ville: initial?.ville ?? '',
      pays: initial?.pays ?? '',
      description: initial?.description ?? '',
      statutRelation: initial?.statutRelation ?? '',
      referentInterne: initial?.referentInterne?.toString() ?? '',
      potentielCollaboration: initial?.potentielCollaboration ?? '',
      notes: initial?.notes ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    if (cleaned.referentInterne) {
      cleaned.referentInterne = Number(cleaned.referentInterne);
    }
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Identité
        </h4>
        <FormField
          label="Nom de l'organisation"
          htmlFor="nomOrganisation"
          required
          error={errors.nomOrganisation?.message}
        >
          <Input
            id="nomOrganisation"
            {...form.register('nomOrganisation')}
            invalid={!!errors.nomOrganisation}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Type" htmlFor="typeOrganisation">
            <Select id="typeOrganisation" {...form.register('typeOrganisation')}>
              <option value="">— Non défini —</option>
              {TYPE_VALUES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t as TypeOrganisation]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Site web" htmlFor="siteWeb" error={errors.siteWeb?.message}>
            <Input
              id="siteWeb"
              type="url"
              placeholder="https://exemple.org"
              {...form.register('siteWeb')}
              invalid={!!errors.siteWeb}
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Localisation
        </h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Territoire" htmlFor="territoire">
            <Input
              id="territoire"
              placeholder="Région, métropole…"
              {...form.register('territoire')}
            />
          </FormField>
          <FormField label="Ville" htmlFor="ville">
            <Input id="ville" {...form.register('ville')} />
          </FormField>
          <FormField label="Pays" htmlFor="pays">
            <Input id="pays" {...form.register('pays')} />
          </FormField>
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Suivi
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Statut de relation" htmlFor="statutRelation">
            <Input
              id="statutRelation"
              placeholder="Partenaire, prospect…"
              {...form.register('statutRelation')}
            />
          </FormField>
          <FormField label="Référent interne" htmlFor="referentInterne">
            <Select
              id="referentInterne"
              {...form.register('referentInterne')}
              disabled={usersQuery.isLoading}
            >
              <option value="">— Personne assignée —</option>
              {usersQuery.data?.users
                .filter((u) => u.actif)
                .map((u) => (
                  <option key={u.idUser} value={u.idUser}>
                    {u.nomComplet}
                  </option>
                ))}
            </Select>
          </FormField>
        </div>
        <FormField label="Potentiel de collaboration" htmlFor="potentielCollaboration">
          <Textarea
            id="potentielCollaboration"
            rows={3}
            placeholder="Ce qui pourrait être fait ensemble…"
            {...form.register('potentielCollaboration')}
          />
        </FormField>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Description & notes
        </h4>
        <FormField label="Description" htmlFor="description">
          <Textarea id="description" rows={3} {...form.register('description')} />
        </FormField>
        <FormField label="Notes internes" htmlFor="notes">
          <Textarea id="notes" rows={4} {...form.register('notes')} />
        </FormField>
      </section>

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
