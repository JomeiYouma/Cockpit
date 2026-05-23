import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  AlertCircle,
  ExternalLink,
  Hash,
  Instagram,
  Linkedin,
  Mail,
  MessageSquarePlus,
  Paperclip,
  Phone,
  RefreshCw,
  Reply,
  Settings,
  Star,
  Trash2,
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
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { shouldSkipConfirm } from '@/lib/confirmSkip';
import { DiscordPanel } from '@/components/inbox/DiscordPanel';
import { WhatsappPanel } from '@/components/inbox/WhatsappPanel';
import { MailHtmlFrame } from '@/components/inbox/MailHtmlFrame';
import { InteractionForm } from '@/components/interactions/InteractionForm';
import { gmailInboxApi, type EmailThread, type EmailMessage } from '@/api/gmail';
import { emailAccountsApi, type EmailCategorie, type EmailSphere } from '@/api/emailAccounts';
import { discordApi } from '@/api/discord';
import { whatsappApi } from '@/api/whatsapp';
import { interactionsApi, type CreateInteractionInput } from '@/api/interactions';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

type Tab = EmailCategorie | 'discord' | 'whatsapp';

const MAIL_TABS: { key: EmailCategorie; label: string }[] = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'newsletter', label: 'Newsletter' },
  { key: 'spam', label: 'Spam' },
  { key: 'autre', label: 'Autre' },
];

function isMailTab(tab: Tab): tab is EmailCategorie {
  return tab === 'inbox' || tab === 'newsletter' || tab === 'spam' || tab === 'autre';
}

/**
 * Lit l'état "non lu" courant du thread depuis le cache (détail thread en
 * priorité, fallback sur les listes inbox). Utilisé pour décider si on doit
 * décrémenter le compteur d'unread lors d'un mark-read ou delete optimistic.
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

const PAGE_SIZE = 25;

export function InboxPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(true);
  const [tab, setTab] = useState<Tab>('inbox');
  const [idAccount, setIdAccount] = useState<number | ''>('');
  const [sphere, setSphere] = useState<EmailSphere | ''>('');
  const [page, setPage] = useState(1);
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

  // Quand un filtre change, on revient à la page 1.
  useEffect(() => {
    setPage(1);
  }, [q, unreadOnly, idAccount, sphere, tab]);

  const threadsQuery = useQuery({
    queryKey: ['gmail', 'inbox', { q, unreadOnly, categorie: tab, page, ...filters }],
    queryFn: () =>
      gmailInboxApi.listThreads({
        q: q || undefined,
        unreadOnly,
        categorie: tab as EmailCategorie,
        ...filters,
        page,
        pageSize: PAGE_SIZE,
      }),
    enabled: isMailTab(tab),
  });

  const countsQuery = useQuery({
    queryKey: ['gmail', 'inbox', 'counts', filters],
    queryFn: () => gmailInboxApi.unreadCounts(filters),
  });
  const counts = countsQuery.data?.counts ?? {};

  // Compteurs unread Discord / WhatsApp pour les pastilles d'onglet.
  const discordStatus = useQuery({
    queryKey: ['discord', 'status'],
    queryFn: () => discordApi.status(),
  });
  const discordUnread = useQuery({
    queryKey: ['discord', 'messages'],
    queryFn: () => discordApi.messages(),
    enabled: !!discordStatus.data?.configured,
    refetchInterval: 60_000,
  });
  const whatsappStatus = useQuery({
    queryKey: ['whatsapp', 'status'],
    queryFn: () => whatsappApi.status(),
    refetchInterval: (query) => (query.state.data?.connected ? 60_000 : 5_000),
  });
  const whatsappUnread = useQuery({
    queryKey: ['whatsapp', 'messages'],
    queryFn: () => whatsappApi.messages(),
    enabled: !!whatsappStatus.data?.connected,
    refetchInterval: 60_000,
  });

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
  const onMailTab = isMailTab(tab);

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-7xl flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Inbox</h1>
          <p className="text-sm text-ink-500">
            Tes messages — mail, Discord, WhatsApp — au même endroit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onMailTab ? (
            <>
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
            </>
          ) : null}
        </div>
      </div>

      {onMailTab && noAccounts ? (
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
          {onMailTab ? (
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
          ) : null}

          <div className="flex flex-wrap gap-1 border-b border-ink-200">
            {MAIL_TABS.map((c) => {
              const count = counts[c.key] ?? 0;
              const active = tab === c.key;
              return (
                <TabButton
                  key={c.key}
                  active={active}
                  count={count}
                  label={c.label}
                  onClick={() => {
                    setTab(c.key);
                    setSelectedThreadId(null);
                    // page=1 est reset par le useEffect qui surveille `tab`.
                  }}
                />
              );
            })}
            <TabButton
              active={tab === 'discord'}
              count={discordUnread.data?.unread ?? 0}
              label="Discord"
              icon={<Hash className="h-3.5 w-3.5" />}
              onClick={() => setTab('discord')}
            />
            <TabButton
              active={tab === 'whatsapp'}
              count={whatsappUnread.data?.unread ?? 0}
              label="WhatsApp"
              icon={<Phone className="h-3.5 w-3.5" />}
              onClick={() => setTab('whatsapp')}
            />
            <ExternalTabButton
              label="LinkedIn"
              icon={<Linkedin className="h-3.5 w-3.5" />}
              href="https://www.linkedin.com/messaging/"
            />
            <ExternalTabButton
              label="Instagram"
              icon={<Instagram className="h-3.5 w-3.5" />}
              href="https://www.instagram.com/direct/inbox/"
            />
          </div>

          {tab === 'discord' ? (
            <DiscordPanel />
          ) : tab === 'whatsapp' ? (
            <WhatsappPanel />
          ) : (
            <div className="grid flex-1 grid-cols-[minmax(300px,1fr)_2fr] gap-3 overflow-hidden">
              <div className="flex min-h-0 flex-col gap-2">
                <ThreadList
                  threads={items}
                  loading={threadsQuery.isLoading}
                  error={threadsQuery.error}
                  selectedId={selectedThreadId}
                  showAccount={idAccount === ''}
                  onSelect={setSelectedThreadId}
                />
                <div className="card-base px-3 py-2">
                  <Pagination
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={threadsQuery.data?.total ?? 0}
                    onPageChange={(p) => {
                      setPage(p);
                      setSelectedThreadId(null);
                    }}
                  />
                </div>
              </div>
              <ThreadDetail
                threadId={selectedThreadId}
                categorie={tab as EmailCategorie}
                onRead={(threadId, markedAsRead) => {
                  // Pas d'invalidate ici : ça déclenche un refetch immédiat
                  // qui revient avec l'ancien état (backend pas encore mis à
                  // jour par la mutation en cours) et écrase l'optimistic
                  // update. Le onSettled de la mutation invalide après la
                  // confirmation backend.
                  if (markedAsRead) {
                    const idx = items.findIndex((t) => t.idThread === threadId);
                    const next = idx >= 0 ? items[idx + 1]?.idThread ?? null : null;
                    setSelectedThreadId(next);
                  }
                }}
                onDeleted={(threadId) => {
                  const idx = items.findIndex((t) => t.idThread === threadId);
                  const next = idx >= 0 ? items[idx + 1]?.idThread ?? null : null;
                  setSelectedThreadId(next);
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------

interface TabButtonProps {
  active: boolean;
  count: number;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

function TabButton({ active, count, label, icon, onClick }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors',
        active
          ? 'border-brand-600 font-medium text-brand-700'
          : 'border-transparent text-ink-500 hover:text-ink-800',
      )}
    >
      {icon}
      {label}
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
}

interface ExternalTabButtonProps {
  label: string;
  icon: React.ReactNode;
  href: string;
}

function ExternalTabButton({ label, icon, href }: ExternalTabButtonProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Ouvre la messagerie dans un nouvel onglet — pas d'inbox unifiée pour ce service."
      className="flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm text-ink-500 transition-colors hover:text-ink-800"
    >
      {icon}
      {label}
      <ExternalLink className="h-3 w-3 text-ink-400" />
    </a>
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
  /** Catégorie de l'onglet courant — sert à patcher le compteur de non-lus. */
  categorie: EmailCategorie;
  onRead: (threadId: number, markedAsRead: boolean) => void;
  onDeleted: (threadId: number) => void;
}

function ThreadDetail({ threadId, categorie, onRead, onDeleted }: ThreadDetailProps) {
  const qc = useQueryClient();
  const [replyOpen, setReplyOpen] = useState(false);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const threadQuery = useQuery({
    queryKey: ['gmail', 'thread', threadId],
    queryFn: () => gmailInboxApi.getThread(threadId!),
    enabled: threadId !== null,
  });

  // Patch optimistic du compteur d'unread affiché sur les pastilles des onglets.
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

  // ---- Optimistic update helpers ----
  // Patche les caches "inbox" (toutes pages/filtres confondus) en appliquant
  // un updater au thread visé. Si le cache filtre `unreadOnly: true` et que
  // le thread devient `lu: true`, on le retire de cette page-là (sinon il
  // resterait affiché alors qu'il ne matche plus le filtre).
  // Retourne un snapshot pour rollback en cas d'erreur.
  const patchInboxCaches = (
    targetId: number,
    update: ((t: EmailThread) => EmailThread) | null /* null = remove */,
  ) => {
    const snap = qc.getQueriesData({ queryKey: ['gmail', 'inbox'] });
    // On itère sur les queries pour avoir accès au queryKey de chacune
    // (setQueriesData ne le passe pas à l'updater).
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
        const updated = page.items.map((t) =>
          t.idThread === targetId ? update(t) : t,
        );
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
      // Snapshot du préfixe `['gmail','inbox']` — inclut déjà liste et counts.
      const threadSnap = qc.getQueryData(['gmail', 'thread', id]);
      // Détecte l'état précédent depuis le cache thread ou, à défaut, la liste.
      const wasUnread = isThreadCurrentlyUnread(qc, id);
      const inboxSnap = patchInboxCaches(id, (t) => ({ ...t, lu }));
      if (wasUnread && lu) patchUnreadCount(-1);
      else if (!wasUnread && !lu) patchUnreadCount(+1);
      qc.setQueryData(['gmail', 'thread', id], (old: unknown) => {
        const data = old as { thread?: EmailThread } | undefined;
        if (!data?.thread) return old;
        return { ...data, thread: { ...data.thread, lu } };
      });
      // Navigation au suivant immédiate.
      onRead(id, lu);
      return { inboxSnap, threadSnap };
    },
    onError: (err, vars, ctx) => {
      // Rollback : le snapshot couvre liste + counts (même préfixe).
      for (const [key, data] of ctx?.inboxSnap ?? []) qc.setQueryData(key, data);
      if (ctx) qc.setQueryData(['gmail', 'thread', vars.id], ctx.threadSnap);
      toast.error(
        'Action impossible',
        err instanceof ApiError ? err.message : 'Erreur',
      );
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
      // Si on supprime un thread non lu, on décrémente aussi le compteur.
      if (isThreadCurrentlyUnread(qc, id)) patchUnreadCount(-1);
      const inboxSnap = patchInboxCaches(id, null);
      // Naviguer immédiatement + fermer le dialog : pas besoin d'attendre.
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
      // Spam de deletes : si d'autres deletes sont encore en cours, on skip
      // l'invalidate — la dernière à finir fera la réconciliation. Sinon un
      // refetch précoce peut ramener des mails déjà supprimés
      // optimistiquement mais pas encore propagés côté backend.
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

// ----------------------------------------------------------------------------

interface InteractionFromMailModalProps {
  open: boolean;
  onClose: () => void;
  thread: EmailThread;
  messages: EmailMessage[];
  loading: boolean;
  onSubmit: (input: CreateInteractionInput) => void;
}

function InteractionFromMailModal({
  open,
  onClose,
  thread,
  messages,
  loading,
  onSubmit,
}: InteractionFromMailModalProps) {
  // On reconstruit un Partial<Interaction> à partir du mail le plus récent.
  const last = messages[messages.length - 1];
  const lastDate = last?.dateMessage ?? thread.dateDernier ?? new Date().toISOString();
  const isFromMe =
    !!last?.fromEmail &&
    !!thread.accountEmail &&
    last.fromEmail.toLowerCase() === thread.accountEmail.toLowerCase();
  const bodyText = last?.bodyText ?? last?.snippet ?? thread.snippet ?? '';

  // Pour le bouton "+ Nouveau contact" du ContactPicker : on propose l'email
  // de l'expéditeur (ou du destinataire si on est l'expéditeur) et on tente
  // d'extraire prénom/nom du "fromName".
  const otherEmail = isFromMe ? last?.toEmails?.[0] : last?.fromEmail;
  const otherName = isFromMe ? null : last?.fromName;
  const [defaultPrenom, defaultNom] = splitName(otherName ?? null);

  const prefill = {
    dateInteraction: lastDate,
    typeInteraction: isFromMe ? ('mail_envoye' as const) : ('mail_recu' as const),
    canal: 'email' as const,
    contactPrincipal: thread.contactAssocie,
    titreInteraction: thread.subject ?? '(sans sujet)',
    resume: bodyText,
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Logguer une interaction depuis ce mail"
      size="lg"
    >
      <InteractionForm
        key={`${thread.idThread}-${open ? 'open' : 'closed'}`}
        initial={prefill}
        defaultContactEmail={otherEmail ?? undefined}
        defaultContactPrenom={defaultPrenom}
        defaultContactNom={defaultNom}
        loading={loading}
        submitLabel="Créer l'interaction"
        onCancel={onClose}
        onSubmit={(raw) => {
          onSubmit({
            ...(raw as CreateInteractionInput),
            origineEmail: 'gmail_manuel',
            ...(last?.externalId ? { emailMessageId: last.externalId } : {}),
          } as CreateInteractionInput);
        }}
      />
    </Modal>
  );
}

/** Découpe naïvement "Prénom Nom" — bon enough pour préremplir un modal. */
function splitName(full: string | null): [string | undefined, string | undefined] {
  if (!full) return [undefined, undefined];
  const cleaned = full.replace(/<[^>]+>/g, '').trim().replace(/^"|"$/g, '');
  if (!cleaned) return [undefined, undefined];
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return [parts[0], undefined];
  return [parts[0], parts.slice(1).join(' ')];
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

  // Resynchronise les valeurs par défaut à chaque ouverture du modal.
  useEffect(() => {
    if (open) {
      setTo(defaultTo);
      setSubject(defaultSubject);
      setBody('');
    }
    // defaultTo / defaultSubject changent quand le thread courant change ;
    // on ne resynchronise que à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
      <div className={bodyHtml ? '' : 'p-3'}>
        {bodyQuery.isLoading && !bodyText && !bodyHtml ? (
          <div className="p-3 text-xs text-ink-400">Chargement…</div>
        ) : bodyHtml ? (
          <MailHtmlFrame html={bodyHtml} />
        ) : bodyText ? (
          <pre className="whitespace-pre-wrap font-sans text-sm text-ink-800">{bodyText}</pre>
        ) : (
          <p className="text-sm text-ink-500">{message.snippet ?? '(corps vide)'}</p>
        )}
      </div>
    </li>
  );
}
