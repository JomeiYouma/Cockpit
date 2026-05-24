import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { MarkdownPreview } from '@/components/ui/MarkdownPreview';
import { NoteForm } from '@/components/notes/NoteForm';
import { InteractionForm } from '@/components/interactions/InteractionForm';
import {
  useCreateNote,
  useDeleteNote,
  useNotesList,
  useUpdateNote,
} from '@/hooks/useNotes';
import { interactionsApi, type CreateInteractionInput } from '@/api/interactions';
import { notionApi, type NotionPage } from '@/api/notion';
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
  const qc = useQueryClient();
  const [selected, setSelected] = useState<NotionPage | null>(null);

  const statusQuery = useQuery({
    queryKey: ['notion', 'status'],
    queryFn: () => notionApi.status(),
    refetchInterval: (q) => (q.state.data?.syncing ? 2000 : 60_000),
  });
  const status = statusQuery.data;

  const pagesQuery = useQuery({
    queryKey: ['notion', 'pages'],
    queryFn: () => notionApi.pages(),
    enabled: !!status?.configured,
  });

  const syncMutation = useMutation({
    mutationFn: () => notionApi.sync(),
    onSuccess: (data) => {
      toast.success(
        `Sync Notion : ${data.synced} page(s) à jour`,
        data.skipped > 0 ? `${data.skipped} déjà à jour` : undefined,
      );
      qc.invalidateQueries({ queryKey: ['notion', 'pages'] });
      qc.invalidateQueries({ queryKey: ['notion', 'status'] });
    },
    onError: (err) =>
      toast.error('Sync impossible', err instanceof Error ? err.message : 'Erreur'),
  });

  if (statusQuery.isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }

  if (!status?.configured) {
    return (
      <Card className="bg-amber-50">
        <div className="flex items-start gap-3 p-2">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="space-y-2 text-sm text-amber-900">
            <p className="font-medium">Intégration Notion non configurée</p>
            <ol className="ml-4 list-decimal space-y-1">
              <li>
                Crée un token d'intégration sur{' '}
                <a
                  href="https://www.notion.so/my-integrations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  notion.so/my-integrations
                </a>
                .
              </li>
              <li>
                Ouvre la page (ou DB) Notion à intégrer, menu « ··· » → « Connexions »
                → sélectionne ton intégration.
              </li>
              <li>
                Ajoute <code className="rounded bg-amber-100 px-1">NOTION_TOKEN=...</code>{' '}
                dans <code className="rounded bg-amber-100 px-1">backend/.env</code>, puis
                au choix :
                <ul className="ml-4 list-disc">
                  <li>
                    <strong>Page-hiérarchie</strong> :{' '}
                    <code className="rounded bg-amber-100 px-1">NOTION_ROOT_PAGE_ID=...</code>{' '}
                    (ID dans l'URL de la page racine, 32 hex). Recommandé pour une
                    arborescence de notes.
                  </li>
                  <li>
                    <strong>Database</strong> :{' '}
                    <code className="rounded bg-amber-100 px-1">NOTION_DATABASE_ID=...</code>{' '}
                    si tes notes sont organisées en table/grid Notion.
                  </li>
                </ul>
              </li>
              <li>Redémarre le backend.</li>
            </ol>
          </div>
        </div>
      </Card>
    );
  }

  const pages = pagesQuery.data?.items ?? [];

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-ink-600">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Connecté</span>
          {status.lastSync ? (
            <span className="text-ink-400">
              · Dernière sync {formatDateTime(status.lastSync)}
            </span>
          ) : (
            <span className="text-ink-400">· Pas encore synchronisé</span>
          )}
        </div>
        <Button
          variant="secondary"
          leftIcon={
            <RefreshCw
              className={cn('h-4 w-4', (syncMutation.isPending || status.syncing) && 'animate-spin')}
            />
          }
          onClick={() => syncMutation.mutate()}
          loading={syncMutation.isPending || status.syncing}
        >
          Sync maintenant
        </Button>
      </div>

      {pagesQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : pages.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="Aucune page synchronisée"
            description="Clique sur « Sync maintenant » pour récupérer les pages de ta DB Notion."
          />
        </Card>
      ) : (
        <ul className="space-y-2">
          {pages.map((p) => (
            <li key={p.idPage}>
              <button
                type="button"
                onClick={() => setSelected(p)}
                className="card-base flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-ink-50"
              >
                {p.iconEmoji ? (
                  <span className="text-xl leading-none">{p.iconEmoji}</span>
                ) : (
                  <FileText className="mt-0.5 h-5 w-5 text-ink-400" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-ink-900">{p.titre}</div>
                  <div className="mt-0.5 line-clamp-1 text-xs text-ink-500">
                    {p.markdownCache.slice(0, 200) || '(corps vide)'}
                  </div>
                  <div className="mt-1 text-xs text-ink-400">
                    Édité {formatDateTime(p.lastEditedTime)}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.iconEmoji ?? ''} ${selected.titre}`.trim() : ''}
        size="xl"
        footer={
          selected ? (
            <>
              <a
                href={selected.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mr-auto inline-flex items-center gap-1.5 text-sm text-brand-700 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Ouvrir dans Notion
              </a>
              <Button onClick={() => setSelected(null)}>Fermer</Button>
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="max-h-[60vh] overflow-y-auto">
            <MarkdownPreview>{selected.markdownCache}</MarkdownPreview>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
