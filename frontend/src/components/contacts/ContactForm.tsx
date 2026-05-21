import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { QuickCreateOrganisationModal } from '@/components/organisations/QuickCreateOrganisationModal';
import {
  CATEGORIE_LABEL,
  CATEGORIE_VALUES,
  STATUT_LABEL,
  STATUT_VALUES,
} from './ContactStatutBadge';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import type { CategorieContact, Contact, NiveauRelation, StatutContact } from '@/types/api';

const NIVEAU_RELATION_VALUES = ['froid', 'tiede', 'chaud', 'strategique'] as const;
const NIVEAU_LABEL: Record<NiveauRelation, string> = {
  froid: 'Froid',
  tiede: 'Tiède',
  chaud: 'Chaud',
  strategique: 'Stratégique',
};

const SOUS_CATEGORIE_SUGGESTIONS: Record<CategorieContact, string[]> = {
  pro: [
    'Client',
    'Prospect',
    'Prestataire',
    'Partenaire',
    'Collaborateur',
    'Mentor',
    'Recruteur',
    'Communauté',
    'Ancien collègue',
    'Ancien client',
  ],
  ami: ['Proche', 'Pote', 'Connaissance'],
  famille: ['Proche', 'Élargie', 'Belle-famille'],
  gaming: ['Équipier', 'Adversaire', 'Communauté', 'Streamer'],
  autre: [],
};

const optEmail = z
  .string()
  .trim()
  .max(320)
  .email('Email invalide')
  .or(z.literal(''))
  .optional();

const optString = (max: number) =>
  z.string().trim().max(max).or(z.literal('')).optional();

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu : AAAA-MM-JJ')
  .or(z.literal(''))
  .optional();

const formSchema = z
  .object({
    prenom: optString(150),
    nom: optString(150),
    fonction: optString(200),
    categorie: z.enum(CATEGORIE_VALUES as [CategorieContact, ...CategorieContact[]]),
    sousCategorie: optString(100),
    emailPrincipal: optEmail,
    emailSecondaire: optEmail,
    telephone: optString(50),
    organisationPrincipale: z.string().optional(),
    statutContact: z.enum(STATUT_VALUES as [StatutContact, ...StatutContact[]]),
    niveauRelation: z.string().optional(),
    sourceInitiale: optString(200),
    consentementMailing: z.boolean(),
    dernierContactDate: optDate,
    prochaineActionDate: optDate,
    notesGenerales: optString(10_000),
  })
  .refine((v) => !!(v.prenom || v.nom || v.emailPrincipal), {
    message: 'Au moins un de prénom, nom ou email doit être rempli',
    path: ['prenom'],
  });

export type ContactFormValues = z.infer<typeof formSchema>;

function emptyToUndef<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === '' || v === undefined) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

interface ContactFormProps {
  initial?: Contact;
  submitLabel?: string;
  loading?: boolean;
  onSubmit: (input: Record<string, unknown>) => Promise<void> | void;
  onCancel: () => void;
}

export function ContactForm({
  initial,
  submitLabel = 'Enregistrer',
  loading,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const orgsQuery = useOrganisationsForSelect();
  const [orgModalOpen, setOrgModalOpen] = useState(false);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      prenom: initial?.prenom ?? '',
      nom: initial?.nom ?? '',
      fonction: initial?.fonction ?? '',
      categorie: initial?.categorie ?? 'pro',
      sousCategorie: initial?.sousCategorie ?? '',
      emailPrincipal: initial?.emailPrincipal ?? '',
      emailSecondaire: initial?.emailSecondaire ?? '',
      telephone: initial?.telephone ?? '',
      organisationPrincipale: initial?.organisationPrincipale?.toString() ?? '',
      statutContact: initial?.statutContact ?? 'a_qualifier',
      niveauRelation: initial?.niveauRelation ?? '',
      sourceInitiale: initial?.sourceInitiale ?? '',
      consentementMailing: initial?.consentementMailing ?? false,
      dernierContactDate: initial?.dernierContactDate ?? '',
      prochaineActionDate: initial?.prochaineActionDate ?? '',
      notesGenerales: initial?.notesGenerales ?? '',
    },
  });

  const submit = form.handleSubmit(async (raw) => {
    const cleaned = emptyToUndef(raw);
    if (cleaned.organisationPrincipale) {
      (cleaned as Record<string, unknown>).organisationPrincipale = Number(
        cleaned.organisationPrincipale,
      );
    }
    await onSubmit(cleaned);
  });

  const errors = form.formState.errors;
  const selectedCategorie = (form.watch('categorie') ?? 'pro') as CategorieContact;

  return (
    <form onSubmit={submit} className="space-y-6">
      {/* Identité */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Identité
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Prénom" htmlFor="prenom" error={errors.prenom?.message}>
            <Input id="prenom" {...form.register('prenom')} invalid={!!errors.prenom} />
          </FormField>
          <FormField label="Nom" htmlFor="nom" error={errors.nom?.message}>
            <Input id="nom" {...form.register('nom')} invalid={!!errors.nom} />
          </FormField>
        </div>
        <FormField label="Fonction" htmlFor="fonction" error={errors.fonction?.message}>
          <Input
            id="fonction"
            placeholder="Directrice du programme, journaliste, chercheur·euse…"
            {...form.register('fonction')}
            invalid={!!errors.fonction}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Catégorie"
            htmlFor="categorie"
            required
            error={errors.categorie?.message}
          >
            <Select id="categorie" {...form.register('categorie')}>
              {CATEGORIE_VALUES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIE_LABEL[c]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField
            label="Sous-catégorie"
            htmlFor="sousCategorie"
            hint="Libre — suggestions selon la catégorie"
            error={errors.sousCategorie?.message}
          >
            <Input
              id="sousCategorie"
              list="sousCategorieSuggestions"
              placeholder="Client, Prospect, Proche…"
              {...form.register('sousCategorie')}
              invalid={!!errors.sousCategorie}
            />
            <datalist id="sousCategorieSuggestions">
              {(SOUS_CATEGORIE_SUGGESTIONS[selectedCategorie] ?? []).map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </FormField>
        </div>
      </section>

      {/* Coordonnées */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Coordonnées
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Email principal"
            htmlFor="emailPrincipal"
            error={errors.emailPrincipal?.message}
          >
            <Input
              id="emailPrincipal"
              type="email"
              placeholder="prenom.nom@exemple.org"
              {...form.register('emailPrincipal')}
              invalid={!!errors.emailPrincipal}
            />
          </FormField>
          <FormField
            label="Email secondaire"
            htmlFor="emailSecondaire"
            error={errors.emailSecondaire?.message}
          >
            <Input
              id="emailSecondaire"
              type="email"
              {...form.register('emailSecondaire')}
              invalid={!!errors.emailSecondaire}
            />
          </FormField>
        </div>
        <FormField label="Téléphone" htmlFor="telephone" error={errors.telephone?.message}>
          <Input
            id="telephone"
            type="tel"
            {...form.register('telephone')}
            invalid={!!errors.telephone}
          />
        </FormField>
      </section>

      {/* Organisation + Suivi */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Rattachement & suivi
        </h4>
        <FormField
          label="Organisation principale"
          htmlFor="organisationPrincipale"
          hint={orgsQuery.isLoading ? 'Chargement des organisations…' : undefined}
        >
          <div className="flex gap-2">
            <Select
              id="organisationPrincipale"
              className="flex-1"
              {...form.register('organisationPrincipale')}
              disabled={orgsQuery.isLoading}
            >
              <option value="">— Aucune —</option>
              {orgsQuery.data?.items.map((o) => (
                <option key={o.idOrganisation} value={o.idOrganisation}>
                  {o.nomOrganisation}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setOrgModalOpen(true)}
            >
              Nouvelle
            </Button>
          </div>
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Statut"
            htmlFor="statutContact"
            error={errors.statutContact?.message}
            required
          >
            <Select id="statutContact" {...form.register('statutContact')}>
              {STATUT_VALUES.map((s) => (
                <option key={s} value={s}>
                  {STATUT_LABEL[s]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Niveau de relation" htmlFor="niveauRelation">
            <Select id="niveauRelation" {...form.register('niveauRelation')}>
              <option value="">— Non défini —</option>
              {NIVEAU_RELATION_VALUES.map((n) => (
                <option key={n} value={n}>
                  {NIVEAU_LABEL[n]}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Source initiale" htmlFor="sourceInitiale">
            <Input
              id="sourceInitiale"
              placeholder="Événement, site web…"
              {...form.register('sourceInitiale')}
            />
          </FormField>
          <FormField
            label="Dernier contact"
            htmlFor="dernierContactDate"
            error={errors.dernierContactDate?.message}
          >
            <Input
              id="dernierContactDate"
              type="date"
              {...form.register('dernierContactDate')}
              invalid={!!errors.dernierContactDate}
            />
          </FormField>
          <FormField
            label="Prochaine action"
            htmlFor="prochaineActionDate"
            error={errors.prochaineActionDate?.message}
          >
            <Input
              id="prochaineActionDate"
              type="date"
              {...form.register('prochaineActionDate')}
              invalid={!!errors.prochaineActionDate}
            />
          </FormField>
        </div>
      </section>

      {/* Newsletter */}
      <section className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Newsletter
        </h4>
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            {...form.register('consentementMailing')}
            className="h-4 w-4 rounded border-ink-300 text-brand-600 focus-visible:ring-brand-500"
          />
          Consentement pour recevoir la newsletter
        </label>
      </section>

      {/* Notes */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Notes
        </h4>
        <FormField htmlFor="notesGenerales" error={errors.notesGenerales?.message}>
          <Textarea
            id="notesGenerales"
            rows={5}
            placeholder="Tout ce qui aidera l'équipe à se souvenir du contact…"
            {...form.register('notesGenerales')}
            invalid={!!errors.notesGenerales}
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

      <QuickCreateOrganisationModal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        onCreated={(org) => {
          form.setValue('organisationPrincipale', String(org.idOrganisation), {
            shouldDirty: true,
          });
        }}
      />
    </form>
  );
}
