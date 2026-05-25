import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { MarkdownPreview } from '@/components/ui/MarkdownPreview';
import { ContactPicker } from '@/components/contacts/ContactPicker';
import { OrganisationPicker } from '@/components/organisations/OrganisationPicker';
import { ProjetPicker } from '@/components/projets/ProjetPicker';
import { TachePicker } from '@/components/taches/TachePicker';
import type { Note, CreateNoteInput, UpdateNoteInput } from '@/api/notes';

interface Props {
  initial?: Note;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: CreateNoteInput | UpdateNoteInput) => Promise<void> | void;
  onCancel: () => void;
  /**
   * Si fourni (et qu'on est en édition d'une note existante), affiche un
   * bouton "Créer une interaction" qui passe la main au parent pour ouvrir
   * un modal d'interaction pré-rempli.
   */
  onConvertToInteraction?: () => void;
}

export function NoteForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
  onConvertToInteraction,
}: Props) {
  const [titre, setTitre] = useState(initial?.titre ?? '');
  const [contenu, setContenu] = useState(initial?.contenuMarkdown ?? '');
  const [tagsInput, setTagsInput] = useState((initial?.tags ?? []).join(', '));
  const [contact, setContact] = useState<number | undefined>(
    initial?.contactAssocie ?? undefined,
  );
  const [organisation, setOrganisation] = useState<number | undefined>(
    initial?.organisationAssociee ?? undefined,
  );
  const [projet, setProjet] = useState<number | undefined>(
    initial?.projetAssocie ?? undefined,
  );
  const [tache, setTache] = useState<number | undefined>(
    initial?.tacheAssociee ?? undefined,
  );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!titre.trim()) return;
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await onSubmit({
      titre: titre.trim(),
      contenuMarkdown: contenu,
      tags,
      contactAssocie: contact ?? null,
      organisationAssociee: organisation ?? null,
      projetAssocie: projet ?? null,
      tacheAssociee: tache ?? null,
    } as UpdateNoteInput);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormField label="Titre" required>
        <Input
          autoFocus
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          placeholder="Titre de la note"
        />
      </FormField>

      <FormField label="Contenu" hint="Markdown (titres, listes, liens, code, tables…). Aperçu live à droite.">
        <div className="grid gap-2 lg:grid-cols-2">
          <Textarea
            rows={14}
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder="# Titre&#10;&#10;Texte libre en markdown…"
            className="font-mono text-sm"
          />
          <div className="min-h-[14rem] overflow-y-auto rounded-md border border-ink-200 bg-surface-2 p-3">
            <MarkdownPreview>{contenu}</MarkdownPreview>
          </div>
        </div>
      </FormField>

      <FormField label="Tags" hint="Séparés par des virgules">
        <Input
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="ex: idée, freelance, todo"
        />
      </FormField>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Rattachement (optionnel)
        </h4>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Contact">
            <ContactPicker value={contact} onChange={setContact} noAutoFocus />
          </FormField>
          <FormField label="Organisation">
            <OrganisationPicker value={organisation} onChange={setOrganisation} noAutoFocus />
          </FormField>
          <FormField label="Projet">
            <ProjetPicker value={projet} onChange={setProjet} noAutoFocus />
          </FormField>
          <FormField label="Tâche">
            <TachePicker
              value={tache}
              onChange={setTache}
              noAutoFocus
              defaultContext={{
                contactAssocie: contact,
                organisationAssociee: organisation,
                projetAssocie: projet,
              }}
            />
          </FormField>
        </div>
      </section>

      <div className="flex items-center justify-between gap-2 border-t border-ink-200 pt-4">
        {initial && onConvertToInteraction ? (
          <Button
            variant="ghost"
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={onConvertToInteraction}
            disabled={loading}
            title="Créer une interaction pré-remplie depuis cette note"
          >
            Créer une interaction
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Annuler
          </Button>
          <Button type="submit" loading={loading} disabled={!titre.trim()}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
