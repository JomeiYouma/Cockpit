import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { useProjetsForSelect } from '@/hooks/useProjets';
import type { Evenement } from '@/api/evenements';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ')
  .or(z.literal(''))
  .optional();

const formSchema = z.object({
  nomEvenement: z.string().trim().min(1, 'Obligatoire').max(300),
  typeEvenement: optString(100),
  dateDebut: optDate,
  dateFin: optDate,
  lieu: optString(300),
  ville: optString(200),
  organisateur: optString(300),
  projetPrincipal: z.string().optional(),
  objectifAtelier21: optString(5000),
  documentsAEnvoyer: optString(5000),
  bilanRapide: optString(10_000),
  nombreContactsGeneres: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : Number(v))),
});

export type EvenementFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined || (typeof v === 'number' && Number.isNaN(v))) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface Props {
  initial?: Evenement;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function EvenementForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: Props) {
  const projetsQuery = useProjetsForSelect();

  const form = useForm<EvenementFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nomEvenement: initial?.nomEvenement ?? '',
      typeEvenement: initial?.typeEvenement ?? '',
      dateDebut: initial?.dateDebut ?? '',
      dateFin: initial?.dateFin ?? '',
      lieu: initial?.lieu ?? '',
      ville: initial?.ville ?? '',
      organisateur: initial?.organisateur ?? '',
      projetPrincipal: initial?.projetPrincipal?.toString() ?? '',
      objectifAtelier21: initial?.objectifAtelier21 ?? '',
      documentsAEnvoyer: initial?.documentsAEnvoyer ?? '',
      bilanRapide: initial?.bilanRapide ?? '',
      nombreContactsGeneres: initial?.nombreContactsGeneres ?? undefined,
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    if (cleaned.projetPrincipal) cleaned.projetPrincipal = Number(cleaned.projetPrincipal);
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={submit} className="space-y-6">
      <FormField
        label="Nom de l'événement"
        htmlFor="nomEvenement"
        required
        error={errors.nomEvenement?.message}
      >
        <Input
          id="nomEvenement"
          {...form.register('nomEvenement')}
          invalid={!!errors.nomEvenement}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Type" htmlFor="typeEvenement">
          <Input
            id="typeEvenement"
            placeholder="Festival, salon, conférence…"
            {...form.register('typeEvenement')}
          />
        </FormField>
        <FormField label="Organisateur" htmlFor="organisateur">
          <Input id="organisateur" {...form.register('organisateur')} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Date de début" htmlFor="dateDebut" error={errors.dateDebut?.message}>
          <Input id="dateDebut" type="date" {...form.register('dateDebut')} />
        </FormField>
        <FormField label="Date de fin" htmlFor="dateFin" error={errors.dateFin?.message}>
          <Input id="dateFin" type="date" {...form.register('dateFin')} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Lieu" htmlFor="lieu">
          <Input id="lieu" placeholder="Adresse ou bâtiment" {...form.register('lieu')} />
        </FormField>
        <FormField label="Ville" htmlFor="ville">
          <Input id="ville" {...form.register('ville')} />
        </FormField>
      </div>

      <FormField label="Projet principal" htmlFor="projetPrincipal">
        <Select
          id="projetPrincipal"
          {...form.register('projetPrincipal')}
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

      <FormField label="Objectif Atelier 21" htmlFor="objectifAtelier21">
        <Textarea
          id="objectifAtelier21"
          rows={3}
          placeholder="Pourquoi on y va, ce qu'on veut en retirer"
          {...form.register('objectifAtelier21')}
        />
      </FormField>

      <FormField label="Documents à envoyer" htmlFor="documentsAEnvoyer">
        <Textarea
          id="documentsAEnvoyer"
          rows={2}
          {...form.register('documentsAEnvoyer')}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Nb contacts générés"
          htmlFor="nombreContactsGeneres"
          hint="À remplir après l'événement"
        >
          <Input
            id="nombreContactsGeneres"
            type="number"
            min={0}
            {...form.register('nombreContactsGeneres')}
          />
        </FormField>
      </div>

      <FormField label="Bilan rapide" htmlFor="bilanRapide">
        <Textarea
          id="bilanRapide"
          rows={4}
          placeholder="Ce qu'on retient à chaud, à compléter après le retour"
          {...form.register('bilanRapide')}
        />
      </FormField>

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
