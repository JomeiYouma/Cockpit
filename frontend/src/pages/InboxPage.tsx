import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Mail,
  Paperclip,
  RefreshCw,
  Star,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { gmailInboxApi, type EmailThread } from '@/api/gmail';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function InboxPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);

  const threadsQuery = useQuery({
    queryKey: ['gmail', 'inbox', { q, unreadOnly }],
    queryFn: () => gmailInboxApi.listThreads({ q: q || undefined, unreadOnly, pageSize: 100 }),
  });

  const syncMutation = useMutation({
    mutationFn: () => gmailInboxApi.sync(50),
    onSuccess: (data) => {
      toast.success(`Sync : ${data.synced} message${data.synced > 1 ? 's' : ''}`);
      qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Erreur';
      toast.error('Sync impossible', msg);
    },
  });

  const items = threadsQuery.data?.items ?? [];

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-7xl flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Inbox</h1>
          <p className="text-sm text-ink-500">
            Boîte de réception Gmail synchronisée — cache local pour rester rapide.
          </p>
        </div>
        <Button
          leftIcon={<RefreshCw className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')} />}
          onClick={() => syncMutation.mutate()}
          loading={syncMutation.isPending}
        >
          Sync
        </Button>
      </div>

      <div className="card-base flex flex-wrap items-center gap-3 p-3">
        <div className="min-w-[260px] flex-1">
          <Input
            placeholder="Rechercher dans sujets et snippets…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="h-4 w-4 rounded border-ink-300 text-brand-600"
          />
          Non lus seulement
        </label>
      </div>

      <div className="grid flex-1 grid-cols-[minmax(280px,1fr)_2fr] gap-3 overflow-hidden">
        <ThreadList
          threads={items}
          loading={threadsQuery.isLoading}
          error={threadsQuery.error}
          selectedId={selectedThreadId}
          onSelect={setSelectedThreadId}
        />
        <ThreadDetail
          threadId={selectedThreadId}
          onRead={() => qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] })}
        />
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------

interface ThreadListProps {
  threads: EmailThread[];
  loading: boolean;
  error: unknown;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function ThreadList({ threads, loading, error, selectedId, onSelect }: ThreadListProps) {
  if (loading) {
    return (
      <div className="card-base space-y-2 overflow-y-auto p-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    const msg = error instanceof ApiError ? error.message : 'Erreur';
    return (
      <div className="card-base p-4">
        <EmptyState
          icon={<AlertCircle className="h-8 w-8 text-red-500" />}
          title="Impossible de charger l'inbox"
          description={msg}
        />
      </div>
    );
  }
  if (threads.length === 0) {
    return (
      <div className="card-base p-4">
        <EmptyState
          icon={<Mail className="h-8 w-8" />}
          title="Aucun message"
          description="Clique sur Sync pour récupérer tes derniers messages Gmail."
        />
      </div>
    );
  }

  return (
    <ul className="card-base divide-y divide-ink-200 overflow-y-auto">
      {threads.map((t) => (
        <li key={t.idThread}>
          <button
            onClick={() => onSelect(t.idThread)}
            className={cn(
              'block w-full px-3 py-3 text-left transition-colors',
              selectedId === t.idThread
                ? 'bg-brand-50'
                : 'hover:bg-ink-50',
              !t.lu && 'font-medium',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 truncate text-sm text-ink-900">
                {!t.lu ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                ) : (
                  <span className="h-2 w-2 shrink-0" />
                )}
                {t.important ? (
                  <Star className="h-3.5 w-3.5 shrink-0 text-amber-500" fill="currentColor" />
                ) : null}
                <span className="truncate">{t.subject || '(sans sujet)'}</span>
              </div>
              {t.nbMessages > 1 ? (
                <Badge tone="neutral">{t.nbMessages}</Badge>
              ) : null}
            </div>
            <div className="mt-1 truncate text-xs text-ink-500">{t.snippet ?? '—'}</div>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-400">
              <span>{t.dateDernier ? formatDateTime(t.dateDernier) : ''}</span>
              {t.contactAssocie ? (
                <Link
                  to={`/contacts/${t.contactAssocie}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  <User className="h-3 w-3" />
                  Contact
                </Link>
              ) : null}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ----------------------------------------------------------------------------

interface ThreadDetailProps {
  threadId: string | null;
  onRead: () => void;
}

function ThreadDetail({ threadId, onRead }: ThreadDetailProps) {
  const qc = useQueryClient();

  const threadQuery = useQuery({
    queryKey: ['gmail', 'thread', threadId],
    queryFn: () => gmailInboxApi.getThread(threadId!),
    enabled: threadId !== null,
  });

  const markReadMutation = useMutation({
    mutationFn: ({ id, lu }: { id: string; lu: boolean }) =>
      gmailInboxApi.setThreadRead(id, lu),
    onSuccess: () => {
      onRead();
      qc.invalidateQueries({ queryKey: ['gmail', 'thread', threadId] });
    },
  });

  if (!threadId) {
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
          <div className="mt-1 flex items-center gap-2 text-xs text-ink-500">
            <span>{thread.nbMessages} message{thread.nbMessages > 1 ? 's' : ''}</span>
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
        <Button
          variant="secondary"
          size="sm"
          onClick={() => markReadMutation.mutate({ id: thread.idThread, lu: !thread.lu })}
          loading={markReadMutation.isPending}
        >
          {thread.lu ? 'Marquer non lu' : 'Marquer lu'}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <ul className="space-y-4">
          {messages.map((m) => (
            <MessageView key={m.idMessage} message={m} />
          ))}
        </ul>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------

function MessageView({ message }: { message: { idMessage: string; fromName: string | null; fromEmail: string | null; dateMessage: string | null; bodyText: string | null; bodyHtml: string | null; hasAttachments: boolean; snippet: string | null; lu: boolean } }) {
  const bodyQuery = useQuery({
    queryKey: ['gmail', 'message', message.idMessage],
    queryFn: () => gmailInboxApi.getMessage(message.idMessage),
    enabled: !message.bodyText && !message.bodyHtml,
  });

  const body = bodyQuery.data?.message ?? message;
  const bodyText = body.bodyText ?? message.bodyText;
  const bodyHtml = body.bodyHtml ?? message.bodyHtml;

  return (
    <li className="rounded-lg border border-ink-200 bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-3 py-2 text-xs text-ink-600">
        <div>
          <span className="font-medium text-ink-900">
            {message.fromName ?? message.fromEmail ?? '—'}
          </span>
          {message.fromName && message.fromEmail ? (
            <span className="ml-1 text-ink-500">&lt;{message.fromEmail}&gt;</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {message.hasAttachments ? <Paperclip className="h-3.5 w-3.5" /> : null}
          {message.dateMessage ? <span>{formatDateTime(message.dateMessage)}</span> : null}
          {!message.lu ? <Badge tone="brand">Non lu</Badge> : null}
        </div>
      </div>
      <div className="p-3">
        {bodyQuery.isLoading && !bodyText && !bodyHtml ? (
          <div className="text-xs text-ink-400">Chargement…</div>
        ) : bodyHtml ? (
          <div
            className="prose prose-sm max-w-none text-sm text-ink-800"
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        ) : bodyText ? (
          <pre className="whitespace-pre-wrap font-sans text-sm text-ink-800">{bodyText}</pre>
        ) : (
          <p className="text-sm text-ink-500">{message.snippet ?? '(corps vide)'}</p>
        )}
      </div>
    </li>
  );
}
