import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { MessageSquarePlus, Reply, Trash2, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { shouldSkipConfirm } from '@/lib/confirmSkip';
import { gmailInboxApi, type EmailThread } from '@/api/gmail';
import {
  interactionsApi,
  type CreateInteractionInput,
} from '@/api/interactions';
import type { EmailCategorie } from '@/api/emailAccounts';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { MessageView } from './MessageView';
import { ReplyModal } from './ReplyModal';
import { InteractionFromMailModal } from './InteractionFromMailModal';

/**
 * Reads the thread's current "unread" state from the cache (thread detail
 * first, falling back to the inbox lists). Used to decide whether the unread
 * counter must be decremented on an optimistic mark-read or delete.
 */
function isThreadCurrentlyUnread(qc: QueryClient, idThread: number): boolean {
  const detail = qc.getQueryData(['gmail', 'thread', idThread]) as
    | { thread?: EmailThread }
    | undefined;
  if (detail?.thread) return !detail.thread.lu;
  for (const [, data] of qc.getQueriesData({ queryKey: ['gmail', 'inbox'] })) {
    const page = data as { items?: EmailThread[] } | undefined;
    const hit = page?.items?.find((t) => t.idThread === idThread);
    if (hit) return !hit.lu;
  }
  return false;
}

interface ThreadDetailProps {
  threadId: number | null;
  /** Category of the current tab, used to patch the unread counter. */
  categorie: EmailCategorie;
  onRead: (threadId: number, markedAsRead: boolean) => void;
  onDeleted: (threadId: number) => void;
}

/**
 * Right-hand column of the inbox: a thread's detail with its messages and
 * actions (reply, log an interaction, mark read/unread, delete). All
 * mutations are optimistic (immediate local patch + invalidate afterwards).
 */
export function ThreadDetail({ threadId, categorie, onRead, onDeleted }: ThreadDetailProps) {
  const qc = useQueryClient();
  const [replyOpen, setReplyOpen] = useState(false);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const threadQuery = useQuery({
    queryKey: ['gmail', 'thread', threadId],
    queryFn: () => gmailInboxApi.getThread(threadId!),
    enabled: threadId !== null,
  });

  // Optimistic patch of the unread counter shown on the tab badges.
  const patchUnreadCount = (delta: number) => {
    qc.setQueriesData({ queryKey: ['gmail', 'inbox', 'counts'] }, (old: unknown) => {
      const data = old as { counts?: Record<string, number> } | undefined;
      if (!data?.counts) return old;
      return {
        ...data,
        counts: {
          ...data.counts,
          [categorie]: Math.max(0, (data.counts[categorie] ?? 0) + delta),
        },
      };
    });
  };

  // Patches the "inbox" caches (all pages/filters) by applying an updater to
  // the target thread. If the cache filters on `unreadOnly: true` and the
  // thread becomes `lu: true`, it is removed from that page (otherwise it
  // would stay visible while no longer matching the filter).
  // Returns a snapshot for rollback on error.
  const patchInboxCaches = (
    targetId: number,
    update: ((t: EmailThread) => EmailThread) | null /* null = remove */,
  ) => {
    const snap = qc.getQueriesData({ queryKey: ['gmail', 'inbox'] });
    // Iterate over the queries to get each one's queryKey
    // (setQueriesData does not pass it to the updater).
    const queries = qc.getQueryCache().findAll({ queryKey: ['gmail', 'inbox'] });
    for (const q of queries) {
      qc.setQueryData(q.queryKey, (old: unknown) => {
        const page = old as { items?: EmailThread[]; total?: number } | undefined;
        if (!page?.items) return old;

        if (update === null) {
          return {
            ...page,
            items: page.items.filter((t) => t.idThread !== targetId),
            total: Math.max(0, (page.total ?? page.items.length) - 1),
          };
        }

        const filters = q.queryKey[2] as { unreadOnly?: boolean } | undefined;
        const isUnreadOnlyView = filters?.unreadOnly === true;
        const updated = page.items.map((t) => (t.idThread === targetId ? update(t) : t));
        const target = updated.find((t) => t.idThread === targetId);
        if (isUnreadOnlyView && target && target.lu) {
          return {
            ...page,
            items: updated.filter((t) => t.idThread !== targetId),
            total: Math.max(0, (page.total ?? page.items.length) - 1),
          };
        }
        return { ...page, items: updated };
      });
    }
    return snap;
  };

  const markReadMutation = useMutation({
    mutationKey: ['gmail', 'mark-read'],
    mutationFn: ({ id, lu }: { id: number; lu: boolean }) =>
      gmailInboxApi.setThreadRead(id, lu),
    onMutate: async ({ id, lu }) => {
      await qc.cancelQueries({ queryKey: ['gmail', 'inbox'] });
      await qc.cancelQueries({ queryKey: ['gmail', 'thread', id] });
      // Snapshot of the `['gmail','inbox']` prefix: already includes list and counts.
      const threadSnap = qc.getQueryData(['gmail', 'thread', id]);
      // Detect the previous state from the thread cache or, failing that, the list.
      const wasUnread = isThreadCurrentlyUnread(qc, id);
      const inboxSnap = patchInboxCaches(id, (t) => ({ ...t, lu }));
      if (wasUnread && lu) patchUnreadCount(-1);
      else if (!wasUnread && !lu) patchUnreadCount(+1);
      qc.setQueryData(['gmail', 'thread', id], (old: unknown) => {
        const data = old as { thread?: EmailThread } | undefined;
        if (!data?.thread) return old;
        return { ...data, thread: { ...data.thread, lu } };
      });
      // Navigate to the next thread immediately.
      onRead(id, lu);
      return { inboxSnap, threadSnap };
    },
    onError: (err, vars, ctx) => {
      // Rollback: the snapshot covers list + counts (same prefix).
      for (const [key, data] of ctx?.inboxSnap ?? []) qc.setQueryData(key, data);
      if (ctx) qc.setQueryData(['gmail', 'thread', vars.id], ctx.threadSnap);
      toast.error('Action impossible', err instanceof ApiError ? err.message : 'Erreur');
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: ['gmail', 'mark-read'] }) > 0) return;
      qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
    },
  });

  const deleteMutation = useMutation({
    mutationKey: ['gmail', 'delete-thread'],
    mutationFn: (id: number) => gmailInboxApi.deleteThread(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['gmail', 'inbox'] });
      // When deleting an unread thread, decrement the counter too.
      if (isThreadCurrentlyUnread(qc, id)) patchUnreadCount(-1);
      const inboxSnap = patchInboxCaches(id, null);
      // Navigate immediately + close the dialog: no need to wait.
      onDeleted(id);
      setDeleteOpen(false);
      return { inboxSnap };
    },
    onSuccess: () => {
      toast.success('Mail supprimé');
    },
    onError: (err, _vars, ctx) => {
      for (const [key, data] of ctx?.inboxSnap ?? []) qc.setQueryData(key, data);
      toast.error(
        'Suppression impossible — mail restauré',
        err instanceof ApiError ? err.message : 'Erreur',
      );
    },
    onSettled: () => {
      // Delete spam: if other deletes are still in flight, skip the
      // invalidate; the last one to finish reconciles. Otherwise an early
      // refetch can bring back e-mails already deleted optimistically but
      // not yet propagated on the backend.
      if (qc.isMutating({ mutationKey: ['gmail', 'delete-thread'] }) > 0) return;
      qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
    },
  });

  const createInteractionMutation = useMutation({
    mutationFn: (input: CreateInteractionInput) => interactionsApi.create(input),
    onSuccess: () => {
      toast.success('Interaction créée');
      qc.invalidateQueries({ queryKey: ['interactions'] });
      setInteractionOpen(false);
    },
    onError: (err) => {
      toast.error(
        "Création de l'interaction impossible",
        err instanceof ApiError ? err.message : 'Erreur',
      );
    },
  });

  if (threadId === null) {
    return (
      <div className="card-base flex items-center justify-center p-8 text-sm text-ink-500">
        Sélectionne un thread pour le lire.
      </div>
    );
  }
  if (threadQuery.isLoading) {
    return (
      <div className="card-base space-y-3 overflow-y-auto p-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (threadQuery.isError || !threadQuery.data) {
    return (
      <div className="card-base p-4">
        <EmptyState title="Thread introuvable" />
      </div>
    );
  }

  const { thread, messages } = threadQuery.data;

  return (
    <div className="card-base flex flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-ink-200 p-4">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-ink-900">
            {thread.subject || '(sans sujet)'}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span>
              {thread.nbMessages} message{thread.nbMessages > 1 ? 's' : ''}
            </span>
            {thread.contactAssocie ? (
              <>
                <span>·</span>
                <Link
                  to={`/contacts/${thread.contactAssocie}`}
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  <User className="h-3 w-3" /> Fiche contact
                </Link>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="sm"
            leftIcon={<Reply className="h-4 w-4" />}
            onClick={() => setReplyOpen(true)}
          >
            Répondre
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={() => setInteractionOpen(true)}
          >
            Interaction
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => markReadMutation.mutate({ id: thread.idThread, lu: !thread.lu })}
            loading={markReadMutation.isPending}
          >
            {thread.lu ? 'Marquer non lu' : 'Marquer lu'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => {
              if (shouldSkipConfirm('delete-mail')) {
                deleteMutation.mutate(thread.idThread);
              } else {
                setDeleteOpen(true);
              }
            }}
            title="Mettre à la corbeille"
          >
            Supprimer
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <ul className="space-y-4">
          {messages.map((m) => (
            <MessageView key={m.idMessage} message={m} />
          ))}
        </ul>
      </div>

      <ReplyModal
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        thread={thread}
        messages={messages}
      />

      {interactionOpen ? (
        <InteractionFromMailModal
          open
          onClose={() => setInteractionOpen(false)}
          thread={thread}
          messages={messages}
          loading={createInteractionMutation.isPending}
          onSubmit={(input) => createInteractionMutation.mutate(input)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate(thread.idThread)}
        title="Mettre à la corbeille ?"
        description={`« ${thread.subject || '(sans sujet)'} » sera déplacé vers la corbeille de ${thread.accountEmail} et retiré de Cockpit.`}
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
        rememberKey="delete-mail"
      />
    </div>
  );
}
