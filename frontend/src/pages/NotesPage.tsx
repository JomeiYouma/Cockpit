import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { NoteForm } from '@/components/notes/NoteForm';
import { InteractionForm } from '@/components/interactions/InteractionForm';
import {
  useCreateNote,
  useDeleteNote,
  useNotesList,
  useUpdateNote,
} from '@/hooks/useNotes';
import { interactionsApi, type CreateInteractionInput } from '@/api/interactions';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Note } from '@/api/notes';

type Tab = 'mes-notes' | 'notion';
const PAGE_SIZE = 25;

export function NotesPage() {
  const [tab, setTab] = useState<Tab>('mes-notes');

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Notes</h1>
        <p className="text-sm text-ink-500">
          Tes notes courtes — libres ou rattachées à un contact, organisation, projet.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-ink-200">
        <TabButton
          active={tab === 'mes-notes'}
          label="Mes notes"
          onClick={() => setTab('mes-notes')}
        />
        <TabButton
          active={tab === 'notion'}
          label="Notion"
          onClick={() => setTab('notion')}
        />
      </div>

      {tab === 'mes-notes' ? <MesNotesPanel /> : <NotionPanel />}
    </div>
  );
}

// ----------------------------------------------------------------------------

interface TabButtonProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

function TabButton({ active, label, onClick }: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'border-b-2 px-3 py-2 text-sm transition-colors',
        active
          ? 'border-brand-600 font-medium text-brand-700'
          : 'border-transparent text-ink-500 hover:text-ink-800',
      )}
    >
      {label}
    </button>
  );
}

// ----------------------------------------------------------------------------

function MesNotesPanel() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [converting, setConverting] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const query = useNotesList({
    q: q || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const createMutation = useCreateNote();
  const updateMutation = useUpdateNote();
  const deleteMutation = useDeleteNote();

  const createInteractionMutation = useMutation({
    mutationFn: (input: CreateInteractionInput) => interactionsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['interactions'] });
      toast.success('Interaction créée depuis la note');
      setConverting(null);
    },
    onError: (err) =>
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur'),
  });

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[280px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input
            placeholder="Rechercher (titre, contenu)…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="pl-8"
          />
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouvelle note
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title={q ? 'Aucune note ne correspond' : 'Aucune note'}
            description={
              q
                ? 'Essaie un autre terme de recherche.'
                : 'Commence par créer ta première note.'
            }
            action={
              !q ? (
                <Button onClick={() => setCreateOpen(true)}>Nouvelle note</Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="space-y-2">
          {items.map((note) => (
            <NoteRow
              key={note.idNote}
              note={note}
              onEdit={() => setEditing(note)}
              onDelete={() => setDeleteTarget(note)}
            />
          ))}
        </ul>
      )}

      <div className="card-base px-3 py-2">
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
        />
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle note"
        size="xl"
      >
        <NoteForm
          loading={createMutation.isPending}
          submitLabel="Créer"
          onCancel={() => setCreateOpen(false)}
          onSubmit={async (input) => {
            try {
              await createMutation.mutateAsync(input as Parameters<typeof createMutation.mutateAsync>[0]);
              toast.success('Note créée');
              setCreateOpen(false);
            } catch (err) {
              toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
            }
          }}
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer la note"
        size="xl"
      >
        {editing ? (
          <NoteForm
            initial={editing}
            loading={updateMutation.isPending}
            onCancel={() => setEditing(null)}
            onConvertToInteraction={() => {
              // Pour ne pas avoir deux modaux ouverts en même temps.
              const note = editing;
              setEditing(null);
              setConverting(note);
            }}
            onSubmit={async (input) => {
              try {
                await updateMutation.mutateAsync({ id: editing.idNote, patch: input });
                toast.success('Note mise à jour');
                setEditing(null);
              } catch (err) {
                toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
              }
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={converting !== null}
        onClose={() => setConverting(null)}
        title="Créer une interaction depuis la note"
        size="lg"
      >
        {converting ? (
          <InteractionForm
            key={converting.idNote}
            initial={{
              dateInteraction: new Date().toISOString(),
              typeInteraction: 'autre',
              canal: 'autre',
              titreInteraction: converting.titre,
              resume: converting.contenuMarkdown,
              contactPrincipal: converting.contactAssocie ?? undefined,
              organisationPrincipale: converting.organisationAssociee ?? undefined,
              projetPrincipal: converting.projetAssocie ?? undefined,
            }}
            loading={createInteractionMutation.isPending}
            submitLabel="Créer l'interaction"
            onCancel={() => setConverting(null)}
            onSubmit={(raw) =>
              createInteractionMutation.mutate(raw as CreateInteractionInput)
            }
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteMutation.mutateAsync(deleteTarget.idNote);
            toast.success('Note supprimée');
            setDeleteTarget(null);
          } catch (err) {
            toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
          }
        }}
        title="Supprimer la note ?"
        description={deleteTarget ? `« ${deleteTarget.titre} » sera supprimée définitivement.` : ''}
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </>
  );
}

// ----------------------------------------------------------------------------

interface NoteRowProps {
  note: Note;
  onEdit: () => void;
  onDelete: () => void;
}

function NoteRow({ note, onEdit, onDelete }: NoteRowProps) {
  const preview = note.contenuMarkdown.slice(0, 200);
  const attachements = [
    note.contactAssocie ? 'Contact' : null,
    note.organisationAssociee ? 'Organisation' : null,
    note.projetAssocie ? 'Projet' : null,
    note.tacheAssociee ? 'Tâche' : null,
  ].filter(Boolean) as string[];

  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        className="card-base group flex w-full flex-col gap-1.5 p-3 text-left transition-colors hover:bg-ink-50"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-ink-900">{note.titre}</div>
            {preview ? (
              <div className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-sm text-ink-600">
                {preview}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="shrink-0 rounded p-1 text-ink-400 opacity-0 transition-opacity hover:bg-ink-100 hover:text-red-600 group-hover:opacity-100"
            aria-label="Supprimer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
          <span>{formatDateTime(note.dateMaj)}</span>
          {note.tags.length > 0 ? (
            <>
              <span>·</span>
              {note.tags.map((t) => (
                <Badge key={t} tone="neutral">
                  {t}
                </Badge>
              ))}
            </>
          ) : null}
          {attachements.length > 0 ? (
            <>
              <span>·</span>
              {attachements.map((a) => (
                <Badge key={a} tone="brand">
                  {a}
                </Badge>
              ))}
            </>
          ) : null}
        </div>
      </button>
    </li>
  );
}

// ----------------------------------------------------------------------------

function NotionPanel() {
  return (
    <Card className="bg-amber-50">
      <div className="space-y-2 p-2 text-sm text-amber-900">
        <p className="font-medium">Intégration Notion non configurée</p>
        <p>
          Cette section affichera tes pages Notion en lecture seule une fois l'intégration
          activée. Elle nécessite un token d'intégration Notion (créé sur{' '}
          <a
            href="https://www.notion.so/my-integrations"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            notion.so/my-integrations
          </a>
          ) et le partage de la DB Notion concernée avec l'intégration.
        </p>
        <p className="text-xs text-amber-800">
          À brancher dans une prochaine itération — pour l'instant, utilise l'onglet « Mes
          notes » pour les notes locales (markdown, rattachables à tes contacts / projets).
        </p>
      </div>
    </Card>
  );
}
