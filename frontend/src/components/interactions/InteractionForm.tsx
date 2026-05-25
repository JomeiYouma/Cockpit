import { useEffect, useRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { ContactPicker } from '@/components/contacts/ContactPicker';
import { OrganisationPicker } from '@/components/organisations/OrganisationPicker';
import { ProjetPicker } from '@/components/projets/ProjetPicker';
import {
  CANAL_LABEL,
  CANAL_VALUES,
  TYPE_LABEL,
  TYPE_VALUES,
} from './TypeInteractionBadge';
import { PRIORITE_LABEL, PRIORITE_VALUES } from '@/components/projets/PrioriteBadge';
import { useQuery } from '@tanstack/react-query';
import { useUsersList } from '@/hooks/useUsers';
import { useContact } from '@/hooks/useContacts';
import { contactsApi } from '@/api/contacts';
import type { Interaction } from '@/types/api';

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ')
  .or(z.literal(''))
  .optional();

const formSchema = z.object({
  dateInteraction: z.string().min(1, 'Obligatoire'),
  typeInteraction: z.enum(TYPE_VALUES as [string, ...string[]]),
  canal: z.string().optional(),
  contactPrincipal: z.string().optional(),
  organisationPrincipale: z.string().optional(),
  projetPrincipal: z.string().optional(),
  titreInteraction: z.string().trim().min(1, 'Obligatoire').max(300),
  resume: optString(20_000),
  suiteADonner: optString(2000),
  documentsEnvoyes: optString(2000),
  responsableInterne: z.string().optional(),
  niveauPriorite: z.string().optional(),
  dateEcheanceSuivi: optDate,
});

export type InteractionFormValues = z.infer<typeof formSchema>;

function clean<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** ISO 8601 → input datetime-local (yyyy-MM-ddThh:mm). */
function isoToLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface InteractionFormProps {
  /** Valeurs initiales — soit une interaction existante (édition), soit un prefill (création depuis un mail, etc.). */
  initial?: Partial<Interaction>;
  /** Pré-remplissages contextuels (ex: ouvert depuis une fiche contact). */
  defaultContext?: {
    contactPrincipal?: number;
    organisationPrincipale?: number;
    projetPrincipal?: number;
  };
  /** Email proposé au modal "+ Nouveau contact" — typiquement le sender d'un mail. */
  defaultContactEmail?: string;
  defaultContactPrenom?: string;
  defaultContactNom?: string;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function InteractionForm({
  initial,
  defaultContext,
  defaultContactEmail,
  defaultContactPrenom,
  defaultContactNom,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
}: InteractionFormProps) {
  const usersQuery = useUsersList();

  const initialDate = initial
    ? isoToLocal(initial.dateInteraction)
    : isoToLocal(new Date().toISOString());

  const form = useForm<InteractionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      dateInteraction: initialDate,
      typeInteraction: initial?.typeInteraction ?? 'mail_envoye',
      canal: initial?.canal ?? '',
      contactPrincipal:
        initial?.contactPrincipal?.toString() ??
        defaultContext?.contactPrincipal?.toString() ??
        '',
      organisationPrincipale:
        initial?.organisationPrincipale?.toString() ??
        defaultContext?.organisationPrincipale?.toString() ??
        '',
      projetPrincipal:
        initial?.projetPrincipal?.toString() ??
        defaultContext?.projetPrincipal?.toString() ??
        '',
      titreInteraction: initial?.titreInteraction ?? '',
      resume: initial?.resume ?? '',
      suiteADonner: initial?.suiteADonner ?? '',
      documentsEnvoyes: initial?.documentsEnvoyes ?? '',
      responsableInterne: initial?.responsableInterne?.toString() ?? '',
      niveauPriorite: initial?.niveauPriorite ?? '',
      dateEcheanceSuivi: initial?.dateEcheanceSuivi ?? '',
    },
  });

  // Watch live des entités rattachées : on a besoin de lire l'orga sélectionnée
  // pour la transmettre au ContactPicker (pré-attache lors du "+ Nouveau contact"),
  // et du contact sélectionné pour pré-remplir org/projet depuis sa fiche.
  const contactPrincipalValue = useWatch({
    control: form.control,
    name: 'contactPrincipal',
  });
  const organisationPrincipaleValue = useWatch({
    control: form.control,
    name: 'organisationPrincipale',
  });
  const contactIdNum = contactPrincipalValue ? Number(contactPrincipalValue) : undefined;
  const orgIdNum = organisationPrincipaleValue
    ? Number(organisationPrincipaleValue)
    : undefined;

  // Pré-remplit org/projet quand on choisit un contact existant qui en a déjà.
  // Ne sur-écrit jamais une valeur saisie par l'utilisateur — uniquement
  // quand le champ cible est encore vide. Suit l'id pour ne déclencher qu'à
  // chaque changement effectif.
  const lastAppliedContactId = useRef<number | undefined>(undefined);
  const selectedContactQuery = useContact(contactIdNum);
  const contactProjetsQuery = useQuery({
    queryKey: ['contacts', 'detail', contactIdNum, 'projets'],
    queryFn: () => contactsApi.listProjets(contactIdNum!),
    enabled: contactIdNum !== undefined,
  });
  useEffect(() => {
    if (!contactIdNum) {
      lastAppliedContactId.current = undefined;
      return;
    }
    if (lastAppliedContactId.current === contactIdNum) return;
    const contact = selectedContactQuery.data?.contact;
    if (!contact) return;
    lastAppliedContactId.current = contactIdNum;
    const currentOrg = form.getValues('organisationPrincipale');
    if (!currentOrg && contact.organisationPrincipale) {
      form.setValue(
        'organisationPrincipale',
        String(contact.organisationPrincipale),
        { shouldDirty: false },
      );
    }
    // Projet : on n'auto-remplit que s'il y a UN SEUL projet rattaché au contact
    // (ambigu sinon — l'utilisateur tranchera lui-même).
    const projetsLies = contactProjetsQuery.data?.items ?? [];
    const currentProjet = form.getValues('projetPrincipal');
    if (!currentProjet && projetsLies.length === 1) {
      form.setValue('projetPrincipal', String(projetsLies[0]!.projet.idProjet), {
        shouldDirty: false,
      });
    }
  }, [contactIdNum, selectedContactQuery.data, contactProjetsQuery.data, form]);

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = clean(raw) as Record<string, unknown>;
    // datetime-local → ISO avec offset
    if (cleaned.dateInteraction) {
      const d = new Date(cleaned.dateInteraction as string);
      cleaned.dateInteraction = d.toISOString();
    }
    for (const key of [
      'contactPrincipal',
      'organisationPrincipale',
      'projetPrincipal',
      'responsableInterne',
    ]) {
      if (cleaned[key]) cleaned[key] = Number(cleaned[key]);
    }
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Date et heure"
            htmlFor="dateInteraction"
            required
            error={errors.dateInteraction?.message}
          >
            <Input
              id="dateInteraction"
              type="datetime-local"
              {...form.register('dateInteraction')}
              invalid={!!errors.dateInteraction}
            />
          </FormField>
          <FormField
            label="Type"
            htmlFor="typeInteraction"
            required
            error={errors.typeInteraction?.message}
          >
            <Select id="typeInteraction" {...form.register('typeInteraction')}>
              {TYPE_VALUES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <FormField
          label="Titre"
          htmlFor="titreInteraction"
          required
          error={errors.titreInteraction?.message}
        >
          <Input
            id="titreInteraction"
            placeholder="En une phrase : ce que tu retiens"
            {...form.register('titreInteraction')}
            invalid={!!errors.titreInteraction}
          />
        </FormField>
        <FormField label="Canal" htmlFor="canal">
          <Select id="canal" {...form.register('canal')}>
            <option value="">— Non précisé —</option>
            {CANAL_VALUES.map((c) => (
              <option key={c} value={c}>
                {CANAL_LABEL[c]}
              </option>
            ))}
          </Select>
        </FormField>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Rattachements
        </h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Contact">
            <Controller
              control={form.control}
              name="contactPrincipal"
              render={({ field }) => (
                <ContactPicker
                  value={field.value ? Number(field.value) : undefined}
                  onChange={(id) => field.onChange(id !== undefined ? String(id) : '')}
                  defaultEmail={defaultContactEmail}
                  defaultPrenom={defaultContactPrenom}
                  defaultNom={defaultContactNom}
                  defaultOrganisationId={orgIdNum}
                  noAutoFocus
                />
              )}
            />
          </FormField>
          <FormField label="Organisation">
            <Controller
              control={form.control}
              name="organisationPrincipale"
              render={({ field }) => (
                <OrganisationPicker
                  value={field.value ? Number(field.value) : undefined}
                  onChange={(id) => field.onChange(id !== undefined ? String(id) : '')}
                  noAutoFocus
                />
              )}
            />
          </FormField>
          <FormField label="Projet">
            <Controller
              control={form.control}
              name="projetPrincipal"
              render={({ field }) => (
                <ProjetPicker
                  value={field.value ? Number(field.value) : undefined}
                  onChange={(id) => field.onChange(id !== undefined ? String(id) : '')}
                  noAutoFocus
                />
              )}
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Contenu
        </h4>
        <FormField label="Résumé" htmlFor="resume">
          <Textarea
            id="resume"
            rows={4}
            placeholder="Ce qui s'est dit, les décisions prises…"
            {...form.register('resume')}
          />
        </FormField>
        <FormField label="Documents envoyés" htmlFor="documentsEnvoyes">
          <Input
            id="documentsEnvoyes"
            placeholder="Liens, références, pièces jointes"
            {...form.register('documentsEnvoyes')}
          />
        </FormField>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Suite & priorité
        </h4>
        <FormField label="Suite à donner" htmlFor="suiteADonner">
          <Textarea
            id="suiteADonner"
            rows={2}
            placeholder="Ce qu'il faudra faire après cette interaction"
            {...form.register('suiteADonner')}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Responsable" htmlFor="responsableInterne">
            <Select
              id="responsableInterne"
              {...form.register('responsableInterne')}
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
          <FormField label="Priorité" htmlFor="niveauPriorite">
            <Select id="niveauPriorite" {...form.register('niveauPriorite')}>
              <option value="">— Non définie —</option>
              {PRIORITE_VALUES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITE_LABEL[p]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField
            label="Échéance suivi"
            htmlFor="dateEcheanceSuivi"
            error={errors.dateEcheanceSuivi?.message}
          >
            <Input
              id="dateEcheanceSuivi"
              type="date"
              {...form.register('dateEcheanceSuivi')}
              invalid={!!errors.dateEcheanceSuivi}
            />
          </FormField>
        </div>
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
