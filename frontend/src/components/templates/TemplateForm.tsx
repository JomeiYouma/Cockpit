import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { TYPE_LABEL, TYPE_VALUES } from './TypeMessageBadge';
import { useProjetsForSelect } from '@/hooks/useProjets';
import type { TemplateEmail } from '@/api/templates';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const formSchema = z.object({
  nomTemplate: z.string().trim().min(1, 'Obligatoire').max(200),
  typeMessage: z.enum(TYPE_VALUES as [string, ...string[]]),
  objetEmail: z.string().trim().min(1, 'Obligatoire').max(500),
  corpsTemplate: z.string().trim().min(1, 'Obligatoire').max(50_000),
  projetAssocie: z.string().optional(),
  lienDossier: z.string().trim().max(500).url('URL invalide').or(z.literal('')).optional(),
  pieceJointeReference: optString(500),
  signatureType: optString(100),
  notesUsage: optString(5000),
});

export type TemplateFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface Props {
  initial?: TemplateEmail;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function TemplateForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: Props) {
  const projetsQuery = useProjetsForSelect();

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nomTemplate: initial?.nomTemplate ?? '',
      typeMessage: initial?.typeMessage ?? 'presentation_projet',
      objetEmail: initial?.objetEmail ?? '',
      corpsTemplate: initial?.corpsTemplate ?? '',
      projetAssocie: initial?.projetAssocie?.toString() ?? '',
      lienDossier: initial?.lienDossier ?? '',
      pieceJointeReference: initial?.pieceJointeReference ?? '',
      signatureType: initial?.signatureType ?? '',
      notesUsage: initial?.notesUsage ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    if (cleaned.projetAssocie) cleaned.projetAssocie = Number(cleaned.projetAssocie);
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Nom du template"
          htmlFor="nomTemplate"
          required
          error={errors.nomTemplate?.message}
        >
          <Input id="nomTemplate" {...form.register('nomTemplate')} invalid={!!errors.nomTemplate} />
        </FormField>
        <FormField
          label="Type de message"
          htmlFor="typeMessage"
          required
          error={errors.typeMessage?.message}
        >
          <Select id="typeMessage" {...form.register('typeMessage')}>
            {TYPE_VALUES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField label="Projet associé" htmlFor="projetAssocie">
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

      <FormField
        label="Objet de l'email"
        htmlFor="objetEmail"
        required
        error={errors.objetEmail?.message}
        hint="Variables : {{prenom}}, {{organisation}}, {{projet}}…"
      >
        <Input
          id="objetEmail"
          {...form.register('objetEmail')}
          invalid={!!errors.objetEmail}
        />
      </FormField>

      <FormField
        label="Corps de l'email"
        htmlFor="corpsTemplate"
        required
        error={errors.corpsTemplate?.message}
        hint="Variables disponibles : {{prenom}} {{nom}} {{nom_complet}} {{organisation}} {{projet}} {{evenement}} {{lien_dossier}} {{signature}}"
      >
        <Textarea
          id="corpsTemplate"
          rows={10}
          className="font-mono text-xs"
          {...form.register('corpsTemplate')}
          invalid={!!errors.corpsTemplate}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Lien dossier par défaut"
          htmlFor="lienDossier"
          error={errors.lienDossier?.message}
        >
          <Input
            id="lienDossier"
            type="url"
            placeholder="https://…"
            {...form.register('lienDossier')}
            invalid={!!errors.lienDossier}
          />
        </FormField>
        <FormField label="Pièce jointe référencée" htmlFor="pieceJointeReference">
          <Input id="pieceJointeReference" {...form.register('pieceJointeReference')} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Type de signature" htmlFor="signatureType">
          <Input
            id="signatureType"
            placeholder="officielle, perso…"
            {...form.register('signatureType')}
          />
        </FormField>
      </div>

      <FormField label="Notes d'usage" htmlFor="notesUsage">
        <Textarea id="notesUsage" rows={3} {...form.register('notesUsage')} />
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
