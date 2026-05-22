import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, RefreshCw, Trash2, Server } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/ui/FormField';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  emailAccountsApi,
  gmailConnectUrl,
  type EmailAccount,
  type EmailSphere,
} from '@/api/emailAccounts';
import { gmailInboxApi } from '@/api/gmail';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';

export function ComptesPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [connectOpen, setConnectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);

  // Toast après retour du callback OAuth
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
                  {acc.provider === 'gmail' ? (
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
                  ) : null}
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
  const [sphere, setSphere] = useState<EmailSphere>('perso');

  return (
    <Modal open={open} onClose={onClose} title="Connecter un compte mail" size="md">
      <div className="space-y-4">
        <div className="rounded-md border border-ink-200 bg-surface p-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-brand-600" />
            <span className="text-sm font-semibold text-ink-900">Gmail</span>
          </div>
          <p className="mt-1 text-xs text-ink-500">
            Connexion via Google OAuth. Tu pourras choisir quel compte Google
            connecter — répète l'opération pour en ajouter plusieurs.
          </p>
          <div className="mt-3">
            <FormField label="Sphère de ce compte">
              <Select
                value={sphere}
                onChange={(e) => setSphere(e.target.value as EmailSphere)}
              >
                <option value="perso">Perso</option>
                <option value="pro">Pro</option>
              </Select>
            </FormField>
          </div>
          <div className="mt-3">
            <Button
              onClick={() => {
                window.location.href = gmailConnectUrl(sphere);
              }}
            >
              Continuer avec Google
            </Button>
          </div>
        </div>

        <div className="rounded-md border border-dashed border-ink-300 bg-ink-50 p-3">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-ink-400" />
            <span className="text-sm font-semibold text-ink-700">
              IMAP (NetCourrier, Mailo, fac…)
            </span>
            <Badge tone="neutral">Bientôt</Badge>
          </div>
          <p className="mt-1 text-xs text-ink-500">
            La connexion des boîtes non-Gmail via IMAP arrive en phase 2.
          </p>
        </div>
      </div>
    </Modal>
  );
}
