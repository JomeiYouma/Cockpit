import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Mail,
  Paperclip,
  RefreshCw,
  Reply,
  Settings,
  Star,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { gmailInboxApi, type EmailThread, type EmailMessage } from '@/api/gmail';
import { emailAccountsApi, type EmailCategorie, type EmailSphere } from '@/api/emailAccounts';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const CATEGORIES: { key: EmailCategorie; label: string }[] = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'newsletter', label: 'Newsletter' },
  { key: 'spam', label: 'Spam' },
  { key: 'autre', label: 'Autre' },
];

export function InboxPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categorie, setCategorie] = useState<EmailCategorie>('inbox');
  const [idAccount, setIdAccount] = useState<number | ''>('');
  const [sphere, setSphere] = useState<EmailSphere | ''>('');
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['email-accounts'],
    queryFn: () => emailAccountsApi.list(),
  });
  const accounts = accountsQuery.data?.accounts ?? [];

  const filters = {
    idAccount: idAccount === '' ? undefined : idAccount,
    sphere: sphere === '' ? undefined : sphere,
  };

  const threadsQuery = useQuery({
    queryKey: ['gmail', 'inbox', { q, unreadOnly, categorie, ...filters }],
    queryFn: () =>
      gmailInboxApi.listThreads({
        q: q || undefined,
        unreadOnly,
        categorie,
        ...filters,
        pageSize: 100,
      }),
  });

  const countsQuery = useQuery({
    queryKey: ['gmail', 'inbox', 'counts', filters],
    queryFn: () => gmailInboxApi.unreadCounts(filters),
  });
  const counts = countsQuery.data?.counts ?? {};

  const syncMutation = useMutation({
    mutationFn: () => gmailInboxApi.sync(filters.idAccount, 50),
    onSuccess: (data) => {
      toast.success(`Sync : ${data.synced} message${data.synced > 1 ? 's' : ''}`);
      qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
    },
    onError: (err) => {
      toast.error('Sync impossible', err instanceof ApiError ? err.message : 'Erreur');
    },
  });

  const items = threadsQuery.data?.items ?? [];
  const noAccounts = !accountsQuery.isLoading && accounts.length === 0;

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-7xl flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Inbox</h1>
          <p className="text-sm text-ink-500">
            Tes boîtes mail synchronisées, classées par catégorie.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/parametres/comptes">
            <Button variant="secondary" leftIcon={<Settings className="h-4 w-4" />}>
              Comptes
            </Button>
          </Link>
          <Button
            leftIcon={
              <RefreshCw className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')} />
            }
            onClick={() => syncMutation.mutate()}
            loading={syncMutation.isPending}
            disabled={noAccounts}
          >
            Sync
          </Button>
        </div>
      </div>

      {noAccounts ? (
        <div className="card-base p-6">
          <EmptyState
            icon={<Mail className="h-8 w-8" />}
            title="Aucun compte mail connecté"
            description="Connecte un compte Gmail pour voir ton inbox ici."
            action={
              <Link to="/parametres/comptes">
                <Button>Connecter un compte</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="card-base flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-[200px] flex-1">
              <Input
                placeholder="Rechercher (sujet, aperçu)…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="min-w-[160px]">
              <Select
                value={idAccount}
                onChange={(e) =>
                  setIdAccount(e.target.value === '' ? '' : Number(e.target.value))
                }
              >
                <option value="">Tous les comptes</option>
                {accounts.map((a) => (
                  <option key={a.idAccount} value={a.idAccount}>
                    {a.email}
                  </option>
                ))}
              </Select>
            </div>
            <div className="min-w-[120px]">
              <Select
                value={sphere}
                onChange={(e) => setSphere(e.target.value as EmailSphere | '')}
              >
                <option value="">Pro + Perso</option>
                <option value="pro">Pro</option>
                <option value="perso">Perso</option>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="h-4 w-4 rounded border-ink-300 text-brand-600"
              />
              Non lus
            </label>
          </div>

          <div className="flex gap-1 border-b border-ink-200">
            {CATEGORIES.map((c) => {
              const count = counts[c.key] ?? 0;
              const active = categorie === c.key;
              return (
                <button
                  key={c.key}
                  onClick={() => {
                    setCategorie(c.key);
                    setSelectedThreadId(null);
                  }}
                  className={cn(
                    'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors',
                    active
                      ? 'border-brand-600 font-medium text-brand-700'
                      : 'border-transparent text-ink-500 hover:text-ink-800',
                  )}
                >
                  {c.label}
                  {count > 0 ? (
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-semibold',
                        active ? 'bg-brand-600 text-white' : 'bg-ink-200 text-ink-600',
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="grid flex-1 grid-cols-[minmax(300px,1fr)_2fr] gap-3 overflow-hidden">
            <ThreadList
              threads={items}
              loading={threadsQuery.isLoading}
              error={threadsQuery.error}
              selectedId={selectedThreadId}
              showAccount={idAccount === ''}
              onSelect={setSelectedThreadId}
            />
            <ThreadDetail
              threadId={selectedThreadId}
              onRead={() => {
                qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------

interface ThreadListProps {
  threads: EmailThread[];
  loading: boolean;
  error: unknown;
  selectedId: number | null;
  showAccount: boolean;
  onSelect: (id: number) => void;
}

function ThreadList({
  threads,
  loading,
  error,
  selectedId,
  showAccount,
  onSelect,
}: ThreadListProps) {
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
    const isApi = error instanceof ApiError;
    const needsReconnect =
      isApi && ((error as ApiError).status === 403 || /refresh|scope|token/i.test((error as ApiError).message));
    return (
      <div className="card-base p-4">
        <EmptyState
          icon={<AlertCircle className="h-8 w-8 text-red-500" />}
          title={needsReconnect ? 'Compte à reconnecter' : "Impossible de charger l'inbox"}
          description={
            needsReconnect
              ? 'Un compte Gmail doit être reconnecté (autorisation expirée).'
              : isApi
                ? (error as ApiError).message
                : 'Erreur'
          }
          action={
            needsReconnect ? (
              <Link to="/parametres/comptes">
                <Button size="sm">Gérer les comptes</Button>
              </Link>
            ) : undefined
          }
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
          description="Rien dans cette catégorie. Clique sur Sync pour rafraîchir."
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
              selectedId === t.idThread ? 'bg-brand-50' : 'hover:bg-ink-50',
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
              {t.nbMessages > 1 ? <Badge tone="neutral">{t.nbMessages}</Badge> : null}
            </div>
            <div className="mt-1 truncate text-xs text-ink-500">{t.snippet ?? '—'}</div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-400">
              <span className="truncate">
                {showAccount ? `${t.accountEmail} · ` : ''}
                {t.dateDernier ? formatDateTime(t.dateDernier) : ''}
              </span>
              {t.contactAssocie ? (
                <Link
                  to={`/contacts/${t.contactAssocie}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex shrink-0 items-center gap-1 text-brand-700 hover:underline"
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
  threadId: number | null;
  onRead: () => void;
}

function ThreadDetail({ threadId, onRead }: ThreadDetailProps) {
  const qc = useQueryClient();
  const [replyOpen, setReplyOpen] = useState(false);

  const threadQuery = useQuery({
    queryKey: ['gmail', 'thread', threadId],
    queryFn: () => gmailInboxApi.getThread(threadId!),
    enabled: threadId !== null,
  });

  const markReadMutation = useMutation({
    mutationFn: ({ id, lu }: { id: number; lu: boolean }) =>
      gmailInboxApi.setThreadRead(id, lu),
    onSuccess: () => {
      onRead();
      qc.invalidateQueries({ queryKey: ['gmail', 'thread', threadId] });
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
            onClick={() => markReadMutation.mutate({ id: thread.idThread, lu: !thread.lu })}
            loading={markReadMutation.isPending}
          >
            {thread.lu ? 'Marquer non lu' : 'Marquer lu'}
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
    </div>
  );
}

// ----------------------------------------------------------------------------

interface ReplyModalProps {
  open: boolean;
  onClose: () => void;
  thread: EmailThread;
  messages: EmailMessage[];
}

function ReplyModal({ open, onClose, thread, messages }: ReplyModalProps) {
  const last = messages[messages.length - 1];
  const defaultTo = last?.fromEmail ?? '';
  const baseSubject = thread.subject ?? '';
  const defaultSubject = /^re\s*:/i.test(baseSubject)
    ? baseSubject
    : `Re: ${baseSubject}`;

  const [to, setTo] = useState(defaultTo);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState('');

  // Resynchronise les valeurs par défaut à chaque ouverture.
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setTo(defaultTo);
    setSubject(defaultSubject);
    setBody('');
    setLastOpen(true);
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  const sendMutation = useMutation({
    mutationFn: () =>
      emailAccountsApi.send(thread.idAccount, {
        to: to.trim(),
        subject: subject.trim(),
        body,
        bodyType: 'text',
      }),
    onSuccess: () => {
      toast.success('Message envoyé');
      onClose();
    },
    onError: (err) => {
      toast.error('Envoi impossible', err instanceof ApiError ? err.message : 'Erreur');
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Répondre"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sendMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={() => sendMutation.mutate()}
            disabled={!to.trim() || !subject.trim() || !body.trim()}
            loading={sendMutation.isPending}
          >
            Envoyer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Destinataire" required>
          <Input type="email" value={to} onChange={(e) => setTo(e.target.value)} />
        </FormField>
        <FormField label="Objet" required>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </FormField>
        <FormField label="Message" required>
          <Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
        </FormField>
        <p className="text-xs text-ink-400">
          Envoyé depuis le compte de ce thread.
        </p>
      </div>
    </Modal>
  );
}

// ----------------------------------------------------------------------------

interface MessageViewData {
  idMessage: number;
  fromName: string | null;
  fromEmail: string | null;
  dateMessage: string | null;
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  snippet: string | null;
  lu: boolean;
}

function MessageView({ message }: { message: MessageViewData }) {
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
