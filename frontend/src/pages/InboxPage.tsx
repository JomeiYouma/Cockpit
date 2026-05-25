import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Hash,
  Instagram,
  Linkedin,
  Mail,
  Phone,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DiscordPanel } from '@/components/inbox/DiscordPanel';
import { WhatsappPanel } from '@/components/inbox/WhatsappPanel';
import { ThreadList } from '@/components/inbox/ThreadList';
import { ThreadDetail } from '@/components/inbox/ThreadDetail';
import { TabButton, ExternalTabButton } from '@/components/inbox/InboxTabs';
import { gmailInboxApi } from '@/api/gmail';
import { emailAccountsApi, type EmailCategorie, type EmailSphere } from '@/api/emailAccounts';
import { discordApi } from '@/api/discord';
import { whatsappApi } from '@/api/whatsapp';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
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

const PAGE_SIZE = 25;

/**
 * Inbox unifiée. Page conteneur qui orchestre :
 *  - les onglets (Inbox/Newsletter/Spam/Autre/Discord/WhatsApp + liens
 *    externes LinkedIn/Instagram)
 *  - les filtres (compte, sphère, unread-only, recherche)
 *  - la liste de threads (ThreadList) et le détail (ThreadDetail)
 *
 * Le détail (mark-read / delete / reply / interaction-from-mail) est
 * entièrement délégué à ThreadDetail pour garder cette page lisible.
 */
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
                  <RefreshCw
                    className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')}
                  />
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
