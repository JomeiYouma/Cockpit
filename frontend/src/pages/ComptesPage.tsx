import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DownloadCloud, Mail, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/ui/FormField';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  emailAccountsApi,
  gmailConnectUrl,
  IMAP_PRESETS,
  type EmailAccount,
  type EmailSphere,
} from '@/api/emailAccounts';
import { gmailInboxApi } from '@/api/gmail';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function ComptesPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [connectOpen, setConnectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);

  // Toast after returning from the OAuth callback
  useEffect(() => {
    if (params.get('gmail') === 'connected') {
      toast.success('Compte Gmail connecté');
      params.delete('gmail');
      setParams(params, { replace: true });
    }
    const err = params.get('gmail_error');
    if (err) {
      toast.error('Connexion Gmail échouée', decodeURIComponent(err));
      params.delete('gmail_error');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const query = useQuery({
    queryKey: ['email-accounts'],
    queryFn: () => emailAccountsApi.list(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, sphere }: { id: number; sphere: EmailSphere }) =>
      emailAccountsApi.updateSphere(id, sphere),
    onSuccess: () => {
      toast.success('Sphère mise à jour');
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => emailAccountsApi.remove(id),
    onSuccess: () => {
      toast.success('Compte déconnecté');
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  const syncMutation = useMutation({
    mutationFn: (idAccount: number) => gmailInboxApi.sync(idAccount, 50),
    onSuccess: (data) => {
      toast.success(`Sync : ${data.synced} message${data.synced > 1 ? 's' : ''}`);
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      qc.invalidateQueries({ queryKey: ['gmail', 'inbox'] });
    },
    onError: (err) => {
      toast.error('Sync impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  // The initial sync is fire-and-forget on the server, so it can run on
  // several accounts in parallel. State is tracked per idAccount rather than
  // through a single mutation (which would only follow the last click).
  const [pendingInitial, setPendingInitial] = useState<Set<number>>(new Set());
  const handleSyncInitial = async (idAccount: number) => {
    setPendingInitial((s) => new Set(s).add(idAccount));
    try {
      const data = await gmailInboxApi.syncInitial(idAccount);
      toast.success(
        `Sync initial lancé (${data.maxMessages} messages)`,
        'Ça tourne en fond — recharge dans quelques minutes.',
      );
    } catch (err) {
      toast.error(
        'Sync initial impossible',
        err instanceof Error ? err.message : 'Erreur',
      );
    } finally {
      setPendingInitial((s) => {
        const next = new Set(s);
        next.delete(idAccount);
        return next;
      });
    }
  };

  const accounts = query.data?.accounts ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Comptes mail</h1>
          <p className="text-sm text-ink-500">
            Connecte plusieurs boîtes mail à Cockpit. Gmail via OAuth ; IMAP
            (NetCourrier, Mailo, fac) arrive bientôt.
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setConnectOpen(true)}>
          Connecter
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Mail className="h-8 w-8" />}
            title="Aucun compte connecté"
            description="Connecte un compte Gmail pour activer l'inbox et le calendrier."
            action={
              <Button
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setConnectOpen(true)}
              >
                Connecter un compte
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {accounts.map((acc) => (
            <li key={acc.idAccount}>
              <Card className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink-900">{acc.email}</span>
                    <Badge tone={acc.provider === 'gmail' ? 'brand' : 'neutral'}>
                      {acc.provider === 'gmail' ? 'Gmail' : 'IMAP'}
                    </Badge>
                    {!acc.actif ? <Badge tone="danger">Inactif</Badge> : null}
                  </div>
                  <div className="mt-1 text-xs text-ink-500">
                    {acc.displayName ?? '—'}
                    {acc.derniereSync
                      ? ` · dernier sync ${formatDateTime(acc.derniereSync)}`
                      : ' · jamais synchronisé'}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-ink-500">Sphère :</span>
                    <div className="w-32">
                      <Select
                        value={acc.sphere}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: acc.idAccount,
                            sphere: e.target.value as EmailSphere,
                          })
                        }
                      >
                        <option value="perso">Perso</option>
                        <option value="pro">Pro</option>
                      </Select>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={
                      <RefreshCw
                        className={
                          syncMutation.isPending && syncMutation.variables === acc.idAccount
                            ? 'h-4 w-4 animate-spin'
                            : 'h-4 w-4'
                        }
                      />
                    }
                    onClick={() => syncMutation.mutate(acc.idAccount)}
                    disabled={syncMutation.isPending}
                  >
                    Sync
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<DownloadCloud className="h-4 w-4" />}
                    onClick={() => handleSyncInitial(acc.idAccount)}
                    loading={pendingInitial.has(acc.idAccount)}
                    title="Rapatrie 2000 messages d'historique en arrière-plan (vs 50 pour Sync)"
                  >
                    Sync initial
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setDeleteTarget(acc)}
                  >
                    Retirer
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ConnectModal open={connectOpen} onClose={() => setConnectOpen(false)} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.idAccount)}
        title="Déconnecter ce compte ?"
        description={
          deleteTarget
            ? `${deleteTarget.email} sera retiré de Cockpit, avec ses mails synchronisés. Le compte mail lui-même n'est pas affecté.`
            : ''
        }
        confirmLabel="Déconnecter"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function ConnectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'gmail' | 'imap'>('gmail');

  return (
    <Modal open={open} onClose={onClose} title="Connecter un compte mail" size="md">
      <div className="space-y-4">
        <div className="flex gap-1 border-b border-ink-200">
          {(['gmail', 'imap'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                'border-b-2 px-3 py-2 text-sm transition-colors',
                tab === t
                  ? 'border-brand-600 font-medium text-brand-700'
                  : 'border-transparent text-ink-500 hover:text-ink-800',
              )}
            >
              {t === 'gmail' ? 'Gmail (API)' : 'IMAP'}
            </button>
          ))}
        </div>

        {tab === 'gmail' ? <GmailConnectTab /> : <ImapConnectTab onDone={onClose} />}
      </div>
    </Modal>
  );
}

function GmailConnectTab() {
  const [sphere, setSphere] = useState<EmailSphere>('perso');
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5 text-brand-600" />
        <span className="text-sm font-semibold text-ink-900">Compte Gmail via OAuth</span>
      </div>
      <p className="text-xs text-ink-500">
        Pour ton compte Gmail principal. Google peut bloquer si l'app n'est pas
        validée — pour tes autres comptes, préfère l'onglet IMAP.
      </p>
      <FormField label="Sphère de ce compte">
        <Select value={sphere} onChange={(e) => setSphere(e.target.value as EmailSphere)}>
          <option value="perso">Perso</option>
          <option value="pro">Pro</option>
        </Select>
      </FormField>
      <Button
        onClick={() => {
          window.location.href = gmailConnectUrl(sphere);
        }}
      >
        Continuer avec Google
      </Button>
    </div>
  );
}

function ImapConnectTab({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [preset, setPreset] = useState('gmail');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [sphere, setSphere] = useState<EmailSphere>('perso');
  const [host, setHost] = useState(IMAP_PRESETS.gmail!.host);
  const [port, setPort] = useState(IMAP_PRESETS.gmail!.port);
  const [tls, setTls] = useState(true);
  const [imapUser, setImapUser] = useState('');
  const [password, setPassword] = useState('');
  const [smtpHost, setSmtpHost] = useState(IMAP_PRESETS.gmail!.smtpHost);
  const [smtpPort, setSmtpPort] = useState(IMAP_PRESETS.gmail!.smtpPort);
  const [smtpSecure, setSmtpSecure] = useState(IMAP_PRESETS.gmail!.smtpSecure);

  const applyPreset = (key: string) => {
    setPreset(key);
    const p = IMAP_PRESETS[key];
    if (p) {
      setHost(p.host);
      setPort(p.port);
      setTls(p.tls);
      setSmtpHost(p.smtpHost);
      setSmtpPort(p.smtpPort);
      setSmtpSecure(p.smtpSecure);
    }
  };

  const createMutation = useMutation({
    mutationFn: () =>
      emailAccountsApi.createImap({
        email: email.trim(),
        displayName: displayName.trim() || undefined,
        sphere,
        imapHost: host.trim(),
        imapPort: port,
        imapUser: (imapUser.trim() || email.trim()),
        imapPassword: password,
        imapTls: tls,
        smtpHost: smtpHost.trim() || undefined,
        smtpPort: smtpHost.trim() ? smtpPort : undefined,
        smtpSecure: smtpHost.trim() ? smtpSecure : undefined,
      }),
    onSuccess: () => {
      toast.success('Compte IMAP connecté');
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      onDone();
    },
    onError: (err) => {
      toast.error('Connexion impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  const presetNote = IMAP_PRESETS[preset]?.note;
  const canSubmit = email.trim() && host.trim() && password && port > 0;

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-500">
        Connecte n'importe quelle boîte via IMAP (Gmail, Mailo, NetCourrier,
        adresse fac…). Pas de validation Google, pas d'expiration.
      </p>

      <FormField label="Fournisseur">
        <Select value={preset} onChange={(e) => applyPreset(e.target.value)}>
          {Object.entries(IMAP_PRESETS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </Select>
      </FormField>
      {presetNote ? (
        <p className="rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
          {presetNote}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Adresse email" required>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="moi@exemple.com"
          />
        </FormField>
        <FormField label="Nom affiché">
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_90px_90px]">
        <FormField label="Serveur IMAP (réception)" required>
          <Input value={host} onChange={(e) => setHost(e.target.value)} />
        </FormField>
        <FormField label="Port" required>
          <Input
            type="number"
            value={port}
            onChange={(e) => setPort(Number(e.target.value))}
          />
        </FormField>
        <FormField label="SSL/TLS">
          <Select
            value={tls ? 'yes' : 'no'}
            onChange={(e) => setTls(e.target.value === 'yes')}
          >
            <option value="yes">Oui</option>
            <option value="no">Non</option>
          </Select>
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_90px_90px]">
        <FormField label="Serveur SMTP (envoi)" hint="Optionnel — pour répondre">
          <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} />
        </FormField>
        <FormField label="Port">
          <Input
            type="number"
            value={smtpPort}
            onChange={(e) => setSmtpPort(Number(e.target.value))}
          />
        </FormField>
        <FormField label="SSL/TLS">
          <Select
            value={smtpSecure ? 'yes' : 'no'}
            onChange={(e) => setSmtpSecure(e.target.value === 'yes')}
          >
            <option value="yes">Oui</option>
            <option value="no">Non</option>
          </Select>
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Identifiant" hint="Souvent = l'adresse email">
          <Input
            value={imapUser}
            onChange={(e) => setImapUser(e.target.value)}
            placeholder="(par défaut : l'email)"
          />
        </FormField>
        <FormField label="Mot de passe" required hint="Mot de passe d'application recommandé">
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Sphère">
        <Select value={sphere} onChange={(e) => setSphere(e.target.value as EmailSphere)}>
          <option value="perso">Perso</option>
          <option value="pro">Pro</option>
        </Select>
      </FormField>

      <div className="flex justify-end">
        <Button
          onClick={() => createMutation.mutate()}
          loading={createMutation.isPending}
          disabled={!canSubmit}
        >
          Tester &amp; connecter
        </Button>
      </div>
    </div>
  );
}
