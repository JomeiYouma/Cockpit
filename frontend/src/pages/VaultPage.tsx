import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Copy,
  KeyRound,
  Lock,
  LockOpen,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { vaultApi, type VaultItemSummary } from '@/api/vault';
import { toast } from '@/lib/toast';

async function copy(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copié`);
  } catch {
    toast.error('Copie impossible');
  }
}

export function VaultPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');

  const statusQuery = useQuery({
    queryKey: ['vault', 'status'],
    queryFn: () => vaultApi.status(),
    refetchInterval: 30_000,
  });
  const state = statusQuery.data?.state;
  const unlocked = state === 'unlocked';

  const itemsQuery = useQuery({
    queryKey: ['vault', 'items', q],
    queryFn: () => vaultApi.items(q || undefined),
    enabled: unlocked,
  });

  const lockMutation = useMutation({
    mutationFn: () => vaultApi.lock(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vault'] }),
  });
  const syncMutation = useMutation({
    mutationFn: () => vaultApi.sync(),
    onSuccess: () => {
      toast.success('Coffre synchronisé');
      qc.invalidateQueries({ queryKey: ['vault', 'items'] });
    },
    onError: (err) => toast.error('Sync impossible', err instanceof Error ? err.message : ''),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Coffre-fort</h1>
          <p className="text-sm text-ink-500">
            Tes mots de passe Vaultwarden, via le client local Bitwarden.
          </p>
        </div>
        {unlocked ? (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={
                <RefreshCw
                  className={syncMutation.isPending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                />
              }
              onClick={() => syncMutation.mutate()}
            >
              Sync
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Lock className="h-4 w-4" />}
              onClick={() => lockMutation.mutate()}
              loading={lockMutation.isPending}
            >
              Verrouiller
            </Button>
          </div>
        ) : null}
      </div>

      {statusQuery.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : state === 'unavailable' ? (
        <Card className="bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">Client Bitwarden injoignable</p>
              <p className="mt-1">
                {statusQuery.data?.message}
              </p>
              <p className="mt-2">
                Installe le CLI Bitwarden, connecte-le à ton Vaultwarden
                (<code className="rounded bg-amber-100 px-1">bw config server …</code> puis{' '}
                <code className="rounded bg-amber-100 px-1">bw login</code>), et lance{' '}
                <code className="rounded bg-amber-100 px-1">bw serve --port 8087</code>.
              </p>
            </div>
          </div>
        </Card>
      ) : state === 'unauthenticated' ? (
        <Card className="bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">CLI Bitwarden non connecté</p>
              <p className="mt-1">
                Lance <code className="rounded bg-amber-100 px-1">bw login</code> sur la
                machine du serveur, puis relance <code className="rounded bg-amber-100 px-1">bw serve</code>.
              </p>
            </div>
          </div>
        </Card>
      ) : state === 'locked' ? (
        <UnlockCard onUnlocked={() => qc.invalidateQueries({ queryKey: ['vault'] })} />
      ) : (
        <>
          <div className="card-base flex items-center gap-2 p-3">
            <Search className="h-4 w-4 shrink-0 text-ink-400" />
            <Input
              placeholder="Rechercher un identifiant…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="border-0 focus-visible:ring-0"
            />
          </div>
          <Card className="p-2">
            {itemsQuery.isLoading ? (
              <div className="space-y-2 p-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !itemsQuery.data?.items.length ? (
              <EmptyState
                icon={<KeyRound className="h-8 w-8" />}
                title="Aucun identifiant"
                description="Aucun résultat dans le coffre."
              />
            ) : (
              <ul className="divide-y divide-ink-100">
                {itemsQuery.data.items.map((it) => (
                  <VaultItemRow key={it.id} item={it} />
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function UnlockCard({ onUnlocked }: { onUnlocked: () => void }) {
  const [password, setPassword] = useState('');
  const unlockMutation = useMutation({
    mutationFn: () => vaultApi.unlock(password),
    onSuccess: (status) => {
      setPassword('');
      if (status.state === 'unlocked') {
        toast.success('Coffre déverrouillé');
        onUnlocked();
      } else {
        toast.error('Déverrouillage échoué');
      }
    },
    onError: (err) =>
      toast.error('Déverrouillage impossible', err instanceof Error ? err.message : ''),
  });

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2">
        <Lock className="h-5 w-5 text-ink-500" />
        <span className="text-sm font-medium text-ink-900">Coffre verrouillé</span>
      </div>
      <p className="text-sm text-ink-500">
        Saisis ton mot de passe maître pour déverrouiller. Il transite par le
        backend jusqu'au client Bitwarden, sans être stocké.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (password) unlockMutation.mutate();
        }}
      >
        <Input
          type="password"
          autoFocus
          placeholder="Mot de passe maître"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="flex-1"
        />
        <Button
          type="submit"
          leftIcon={<LockOpen className="h-4 w-4" />}
          disabled={!password}
          loading={unlockMutation.isPending}
        >
          Déverrouiller
        </Button>
      </form>
    </Card>
  );
}

function VaultItemRow({ item }: { item: VaultItemSummary }) {
  const [busy, setBusy] = useState(false);

  const copyPassword = async () => {
    setBusy(true);
    try {
      const { item: detail } = await vaultApi.item(item.id);
      if (detail.password) await copy(detail.password, 'Mot de passe');
      else toast.info('Pas de mot de passe sur cet item');
    } catch (err) {
      toast.error('Lecture impossible', err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex items-center justify-between gap-3 px-2 py-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-ink-400" />
          <span className="truncate text-sm font-medium text-ink-900">{item.name}</span>
          {item.hasTotp ? <Badge tone="neutral">2FA</Badge> : null}
        </div>
        {item.username ? (
          <div className="mt-0.5 truncate pl-6 text-xs text-ink-500">{item.username}</div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {item.username ? (
          <button
            onClick={() => copy(item.username!, 'Identifiant')}
            className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
            title="Copier l'identifiant"
          >
            <Copy className="h-4 w-4" />
          </button>
        ) : null}
        {item.hasPassword ? (
          <Button size="sm" variant="secondary" onClick={copyPassword} loading={busy}>
            <KeyRound className="h-4 w-4" />
            Mot de passe
          </Button>
        ) : null}
      </div>
    </li>
  );
}
