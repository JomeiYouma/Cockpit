import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { useProjetsForSelect } from '@/hooks/useProjets';
import type { MailingSegment } from '@/api/mailing';

const formSchema = z.object({
  nomSegment: z.string().trim().min(1, 'Obligatoire').max(200),
  sendyListId: z.string().trim().min(1, 'Obligatoire').max(200),
  typeSegment: z
    .enum(['newsletter_generale', 'programme', 'evenementiel', 'partenaires', 'presse'])
    .or(z.literal(''))
    .optional(),
  projetAssocie: z.string().optional(),
  description: z.string().trim().max(2000).or(z.literal('')).optional(),
});

export type SegmentFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface Props {
  initial?: MailingSegment;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function MailingSegmentForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: Props) {
  const projetsQuery = useProjetsForSelect();
  const form = useForm<SegmentFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nomSegment: initial?.nomSegment ?? '',
      sendyListId: initial?.sendyListId ?? '',
      typeSegment: initial?.typeSegment ?? '',
      projetAssocie: initial?.projetAssocie?.toString() ?? '',
      description: initial?.description ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    if (cleaned.projetAssocie) cleaned.projetAssocie = Number(cleaned.projetAssocie);
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormField
        label="Nom du segment"
        htmlFor="nomSegment"
        required
        error={errors.nomSegment?.message}
      >
        <Input id="nomSegment" {...form.register('nomSegment')} invalid={!!errors.nomSegment} />
      </FormField>

      <FormField
        label="ID de liste Sendy"
        htmlFor="sendyListId"
        required
        error={errors.sendyListId?.message}
        hint="L'identifiant chiffré fourni par Sendy (apparaît dans l'URL de la liste)"
      >
        <Input
          id="sendyListId"
          {...form.register('sendyListId')}
          invalid={!!errors.sendyListId}
          className="font-mono text-xs"
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Type de segment" htmlFor="typeSegment">
          <Select id="typeSegment" {...form.register('typeSegment')}>
            <option value="">— Non défini —</option>
            <option value="newsletter_generale">Newsletter générale</option>
            <option value="programme">Programme</option>
            <option value="evenementiel">Événementiel</option>
            <option value="partenaires">Partenaires</option>
            <option value="presse">Presse</option>
          </Select>
        </FormField>
        <FormField label="Projet associé" htmlFor="projetAssocie">
          <Select id="projetAssocie" {...form.register('projetAssocie')}>
            <option value="">— Aucun —</option>
            {projetsQuery.data?.items.map((p) => (
              <option key={p.idProjet} value={p.idProjet}>
                {p.nomProjet}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField label="Description" htmlFor="description">
        <Textarea id="description" rows={3} {...form.register('description')} />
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
