import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { ContactPicker } from '@/components/contacts/ContactPicker';
import { OrganisationPicker } from '@/components/organisations/OrganisationPicker';
import { ProjetPicker } from '@/components/projets/ProjetPicker';
import type { Note, CreateNoteInput, UpdateNoteInput } from '@/api/notes';

interface Props {
  initial?: Note;
  loading?: boolean;
  submitLabel?: string;
  onSubmit: (input: CreateNoteInput | UpdateNoteInput) => Promise<void> | void;
  onCancel: () => void;
}

export function NoteForm({
  initial,
  loading,
  submitLabel = 'Enregistrer',
  onSubmit,
  onCancel,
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
  const [projet, setProjet] = useState<number | undefined>(initial?.projetAssocie ?? undefined);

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

      <FormField label="Contenu" hint="Markdown supporté (titres, listes, liens, code…)">
        <Textarea
          rows={12}
          value={contenu}
          onChange={(e) => setContenu(e.target.value)}
          placeholder="# Titre&#10;&#10;Texte libre en markdown…"
          className="font-mono text-sm"
        />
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
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Contact">
            <ContactPicker value={contact} onChange={setContact} noAutoFocus />
          </FormField>
          <FormField label="Organisation">
            <OrganisationPicker value={organisation} onChange={setOrganisation} noAutoFocus />
          </FormField>
          <FormField label="Projet">
            <ProjetPicker value={projet} onChange={setProjet} noAutoFocus />
          </FormField>
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t border-ink-200 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
          Annuler
        </Button>
        <Button type="submit" loading={loading} disabled={!titre.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
