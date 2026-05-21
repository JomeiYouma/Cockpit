import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { PRIORITE_LABEL, PRIORITE_VALUES } from './PrioriteBadge';
import { useUsersList } from '@/hooks/useUsers';
import type { Projet } from '@/types/api';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ')
  .or(z.literal(''))
  .optional();

const baseSchema = {
  nomProjet: z.string().trim().min(1, 'Obligatoire').max(200),
  typeProjet: optString(100),
  descriptionCourte: optString(1000),
  responsableInterne: z.string().optional(),
  coResponsable: z.string().optional(),
  phaseProjet: optString(100),
  priorite: z.string().optional(),
  dateDebut: optDate,
  dateFin: optDate,
  publicsCibles: optString(2000),
  documentsReference: optString(2000),
  lienDossier: z.string().trim().max(500).url('URL invalide').or(z.literal('')).optional(),
};

const createSchema = z.object({
  ...baseSchema,
  codeProjet: z
    .string()
    .trim()
    .min(1, 'Obligatoire')
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'kebab-case minuscules (lettres, chiffres, tirets)'),
});

const updateSchema = z.object(baseSchema);

export type ProjetFormCreateValues = z.infer<typeof createSchema>;
export type ProjetFormUpdateValues = z.infer<typeof updateSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface ProjetFormProps {
  initial?: Projet;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function ProjetForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: ProjetFormProps) {
  const isEdit = !!initial;
  const usersQuery = useUsersList();

  const form = useForm<ProjetFormCreateValues>({
    resolver: zodResolver(isEdit ? updateSchema : createSchema),
    defaultValues: {
      nomProjet: initial?.nomProjet ?? '',
      codeProjet: initial?.codeProjet ?? '',
      typeProjet: initial?.typeProjet ?? '',
      descriptionCourte: initial?.descriptionCourte ?? '',
      responsableInterne: initial?.responsableInterne?.toString() ?? '',
      coResponsable: initial?.coResponsable?.toString() ?? '',
      phaseProjet: initial?.phaseProjet ?? '',
      priorite: initial?.priorite ?? '',
      dateDebut: initial?.dateDebut ?? '',
      dateFin: initial?.dateFin ?? '',
      publicsCibles: initial?.publicsCibles ?? '',
      documentsReference: initial?.documentsReference ?? '',
      lienDossier: initial?.lienDossier ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    // codeProjet not allowed in edit mode
    if (isEdit) delete cleaned.codeProjet;
    if (cleaned.responsableInterne)
      cleaned.responsableInterne = Number(cleaned.responsableInterne);
    if (cleaned.coResponsable) cleaned.coResponsable = Number(cleaned.coResponsable);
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
          label="Nom du projet"
          htmlFor="nomProjet"
          required
          error={errors.nomProjet?.message}
        >
          <Input
            id="nomProjet"
            {...form.register('nomProjet')}
            invalid={!!errors.nomProjet}
          />
        </FormField>
        <FormField
          label="Code du projet (slug)"
          htmlFor="codeProjet"
          required={!isEdit}
          error={errors.codeProjet?.message}
          hint={isEdit ? 'Immutable après création' : 'kebab-case minuscules, ex: regenbox'}
        >
          <Input
            id="codeProjet"
            {...form.register('codeProjet')}
            invalid={!!errors.codeProjet}
            disabled={isEdit}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Type de projet" htmlFor="typeProjet">
            <Input
              id="typeProjet"
              placeholder="Programme, expérimentation…"
              {...form.register('typeProjet')}
            />
          </FormField>
          <FormField label="Phase actuelle" htmlFor="phaseProjet">
            <Select id="phaseProjet" {...form.register('phaseProjet')}>
              <option value="">— Non défini —</option>
              <option value="ideation">Idéation</option>
              <option value="cadrage">Cadrage</option>
              <option value="actif">Actif</option>
              <option value="pause">En pause</option>
              <option value="bilan">Bilan</option>
              <option value="archive">Archivé</option>
            </Select>
          </FormField>
        </div>
        <FormField label="Description courte" htmlFor="descriptionCourte">
          <Textarea
            id="descriptionCourte"
            rows={3}
            {...form.register('descriptionCourte')}
          />
        </FormField>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Responsabilités & priorité
        </h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Responsable interne" htmlFor="responsableInterne">
            <Select
              id="responsableInterne"
              {...form.register('responsableInterne')}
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
          <FormField label="Co-responsable" htmlFor="coResponsable">
            <Select
              id="coResponsable"
              {...form.register('coResponsable')}
              disabled={usersQuery.isLoading}
            >
              <option value="">— Aucun —</option>
              {usersQuery.data?.users
                .filter((u) => u.actif)
                .map((u) => (
                  <option key={u.idUser} value={u.idUser}>
                    {u.nomComplet}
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
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Calendrier & publics
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Date de début" htmlFor="dateDebut" error={errors.dateDebut?.message}>
            <Input
              id="dateDebut"
              type="date"
              {...form.register('dateDebut')}
              invalid={!!errors.dateDebut}
            />
          </FormField>
          <FormField label="Date de fin" htmlFor="dateFin" error={errors.dateFin?.message}>
            <Input
              id="dateFin"
              type="date"
              {...form.register('dateFin')}
              invalid={!!errors.dateFin}
            />
          </FormField>
        </div>
        <FormField label="Publics cibles" htmlFor="publicsCibles">
          <Textarea
            id="publicsCibles"
            rows={2}
            placeholder="Acteurs publics, étudiants, citoyens…"
            {...form.register('publicsCibles')}
          />
        </FormField>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Ressources
        </h4>
        <FormField
          label="Lien vers le dossier projet"
          htmlFor="lienDossier"
          error={errors.lienDossier?.message}
        >
          <Input
            id="lienDossier"
            type="url"
            placeholder="https://drive.google.com/…"
            {...form.register('lienDossier')}
            invalid={!!errors.lienDossier}
          />
        </FormField>
        <FormField label="Documents de référence" htmlFor="documentsReference">
          <Textarea
            id="documentsReference"
            rows={2}
            placeholder="Notes, liens vers les délivrables clés…"
            {...form.register('documentsReference')}
          />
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
