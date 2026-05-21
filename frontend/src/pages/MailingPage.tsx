import { useMemo, useState } from 'react';
import { Mail, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { FormField } from '@/components/ui/FormField';
import { Card } from '@/components/ui/Card';
import { MailingSegmentForm } from '@/components/mailing/MailingSegmentForm';
import {
  STATUT_LABEL,
  STATUT_VALUES,
  SubscriptionStatusBadge,
} from '@/components/mailing/SubscriptionStatusBadge';
import { cn } from '@/lib/cn';
import {
  useCreateSegment,
  useCreateSubscription,
  useDeactivateSegment,
  useSegmentsList,
  useSegmentsForSelect,
  useSubscriptionsList,
  useSyncMailing,
  useUnsubscribe,
  useUpdateSegment,
} from '@/hooks/useMailing';
import { useContactsList } from '@/hooks/useContacts';
import { useMe } from '@/hooks/useAuth';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import type {
  ContactMailing,
  MailingSegment,
  StatutSubscription,
} from '@/api/mailing';

type Tab = 'segments' | 'subscriptions';

const PAGE_SIZE = 25;

export function MailingPage() {
  const [tab, setTab] = useState<Tab>('segments');
  const { data: me } = useMe();
  const isAdmin = me?.user?.role === 'admin';
  const syncMutation = useSyncMailing();

  const handleSync = async () => {
    try {
      const result = await syncMutation.mutateAsync();
      toast.success(
        `Synchro Sendy terminée`,
        `${result.succeeded} ok · ${result.failed} erreur(s) sur ${result.processed}`,
      );
    } catch (err) {
      toast.error('Synchro impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Newsletter (Sendy)</h1>
          <p className="text-sm text-ink-500">
            Gère les listes Sendy, les abonnements et la synchro vers ton instance Sendy.
          </p>
        </div>
        {isAdmin ? (
          <Button
            variant="secondary"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={handleSync}
            loading={syncMutation.isPending}
          >
            Synchroniser maintenant
          </Button>
        ) : null}
      </div>

      <div className="flex gap-1 border-b border-ink-200">
        {(
          [
            ['segments', 'Segments'],
            ['subscriptions', 'Abonnements'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'border-b-2 px-4 py-2 text-sm transition-colors',
              tab === key
                ? 'border-brand-600 text-brand-700 font-medium'
                : 'border-transparent text-ink-500 hover:text-ink-800',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'segments' ? <SegmentsTab /> : <SubscriptionsTab />}
    </div>
  );
}

// =========================================================
// Segments
// =========================================================

function SegmentsTab() {
  const [q, setQ] = useState('');
  const [actif, setActif] = useState<'true' | 'false' | 'all'>('true');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<MailingSegment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MailingSegment | null>(null);

  const query = useSegmentsList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    actif: actif === 'all' ? 'all' : actif === 'true',
  });

  const createMutation = useCreateSegment();
  const updateMutation = useUpdateSegment();
  const deactivateMutation = useDeactivateSegment();

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(
        input as Parameters<typeof createMutation.mutateAsync>[0],
      );
      toast.success('Segment créé');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idSegment, patch: input });
      toast.success('Segment mis à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    try {
      await deactivateMutation.mutateAsync(deleteTarget.idSegment);
      toast.success('Segment désactivé');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Désactivation impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<MailingSegment>[] = [
    {
      key: 'nom',
      header: 'Segment',
      cell: (s) => (
        <div>
          <div className="font-medium text-ink-900">{s.nomSegment}</div>
          {s.typeSegment ? (
            <div className="text-xs text-ink-500">{s.typeSegment}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'sendy',
      header: 'Sendy list ID',
      cell: (s) => <code className="text-xs text-ink-600">{s.sendyListId}</code>,
    },
    {
      key: 'actif',
      header: 'État',
      cell: (s) =>
        s.actif ? (
          <Badge tone="success">Actif</Badge>
        ) : (
          <Badge tone="danger">Désactivé</Badge>
        ),
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      cell: (s) =>
        s.actif ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(s);
            }}
            className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
            aria-label="Désactiver"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Rechercher…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[140px]">
          <Select value={actif} onChange={(e) => setActif(e.target.value as 'true' | 'false' | 'all')}>
            <option value="true">Actifs</option>
            <option value="false">Désactivés</option>
            <option value="all">Tous</option>
          </Select>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouveau segment
        </Button>
      </div>

      <DataTable<MailingSegment>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(s) => s.idSegment}
        onRowClick={(s) => setEditing(s)}
        emptyState={
          <EmptyState
            icon={<Mail className="h-8 w-8" />}
            title="Aucun segment"
            description="Crée tes listes Sendy pour pouvoir y abonner des contacts."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer un segment
              </Button>
            }
          />
        }
      />

      {query.data && query.data.total > PAGE_SIZE ? (
        <Pagination
          page={query.data.page}
          pageSize={query.data.pageSize}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nouveau segment" size="lg">
        <MailingSegmentForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer le segment"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer le segment"
        size="lg"
      >
        {editing ? (
          <MailingSegmentForm
            initial={editing}
            loading={updateMutation.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={handleUpdate}
            submitLabel="Enregistrer"
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeactivate}
        title="Désactiver ce segment ?"
        description="Les abonnements existants restent mais ne seront plus synchronisés."
        confirmLabel="Désactiver"
        tone="danger"
        loading={deactivateMutation.isPending}
      />
    </div>
  );
}

// =========================================================
// Souscriptions
// =========================================================

function SubscriptionsTab() {
  const [segmentFilter, setSegmentFilter] = useState('');
  const [statutFilter, setStatutFilter] = useState<StatutSubscription | ''>('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [unsubTarget, setUnsubTarget] = useState<ContactMailing | null>(null);

  const segmentsQuery = useSegmentsForSelect();
  const segmentsById = useMemo(() => {
    const m = new Map<number, string>();
    segmentsQuery.data?.items.forEach((s) => m.set(s.idSegment, s.nomSegment));
    return m;
  }, [segmentsQuery.data]);

  const query = useSubscriptionsList({
    page,
    pageSize: PAGE_SIZE,
    segment: segmentFilter ? Number(segmentFilter) : undefined,
    statutSubscription: (statutFilter || undefined) as StatutSubscription | undefined,
  });

  const unsubscribeMutation = useUnsubscribe();

  const handleUnsubscribe = async () => {
    if (!unsubTarget) return;
    try {
      await unsubscribeMutation.mutateAsync(unsubTarget.idContactMailing);
      toast.success('Désabonnement enregistré', 'Sendy a été notifié si configuré');
      setUnsubTarget(null);
    } catch (err) {
      toast.error('Désinscription impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<ContactMailing>[] = [
    {
      key: 'email',
      header: 'Email',
      cell: (s) => <span className="text-ink-900">{s.emailUtilise}</span>,
    },
    {
      key: 'segment',
      header: 'Segment',
      cell: (s) => segmentsById.get(s.segment) ?? `#${s.segment}`,
    },
    {
      key: 'statut',
      header: 'Statut',
      cell: (s) => <SubscriptionStatusBadge statut={s.statutSubscription} />,
    },
    {
      key: 'sync',
      header: 'Dernière synchro',
      cell: (s) => (
        <span className="text-ink-600">{s.dateSync ? formatDateTime(s.dateSync) : '—'}</span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      cell: (s) =>
        s.notes ? (
          <span className="text-xs text-ink-500" title={s.notes}>
            {s.notes.length > 40 ? `${s.notes.slice(0, 40)}…` : s.notes}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      cell: (s) =>
        s.statutSubscription !== 'desinscrit' ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setUnsubTarget(s);
            }}
            className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
            aria-label="Désinscrire"
            title="Désinscrire"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Select
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous segments</option>
            {segmentsQuery.data?.items.map((s) => (
              <option key={s.idSegment} value={s.idSegment}>
                {s.nomSegment}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-[180px]">
          <Select
            value={statutFilter}
            onChange={(e) => {
              setStatutFilter(e.target.value as StatutSubscription | '');
              setPage(1);
            }}
          >
            <option value="">Tous statuts</option>
            {STATUT_VALUES.map((s) => (
              <option key={s} value={s}>
                {STATUT_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
        <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouvel abonnement
        </Button>
      </div>

      <DataTable<ContactMailing>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(s) => s.idContactMailing}
        emptyState={
          <EmptyState
            icon={<Mail className="h-8 w-8" />}
            title="Aucun abonnement"
            description="Crée des abonnements pour qu'ils soient poussés vers Sendy au prochain sync."
            action={
              <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Abonner un contact
              </Button>
            }
          />
        }
      />

      {query.data && query.data.total > PAGE_SIZE ? (
        <Pagination
          page={query.data.page}
          pageSize={query.data.pageSize}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <SubscribeModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <ConfirmDialog
        open={unsubTarget !== null}
        onClose={() => setUnsubTarget(null)}
        onConfirm={handleUnsubscribe}
        title="Désinscrire ce contact ?"
        description="Sendy sera notifié et l'abonnement passera en statut 'désinscrit'."
        confirmLabel="Désinscrire"
        tone="danger"
        loading={unsubscribeMutation.isPending}
      />
    </div>
  );
}

function SubscribeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [contactSearch, setContactSearch] = useState('');
  const [contactId, setContactId] = useState<number | null>(null);
  const [segmentId, setSegmentId] = useState('');
  const [emailUtilise, setEmailUtilise] = useState('');
  const [sourceSync, setSourceSync] = useState('');

  const contactsQuery = useContactsList({ q: contactSearch || undefined, pageSize: 8 });
  const segmentsQuery = useSegmentsForSelect();
  const createMutation = useCreateSubscription();

  const reset = () => {
    setContactSearch('');
    setContactId(null);
    setSegmentId('');
    setEmailUtilise('');
    setSourceSync('');
  };

  const submit = async () => {
    if (!contactId || !segmentId) return;
    try {
      await createMutation.mutateAsync({
        contact: contactId,
        segment: Number(segmentId),
        emailUtilise: emailUtilise || undefined,
        sourceSync: sourceSync || undefined,
      });
      toast.success('Abonnement créé', 'Sera synchronisé vers Sendy au prochain run.');
      reset();
      onClose();
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Nouvel abonnement"
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              reset();
              onClose();
            }}
            disabled={createMutation.isPending}
          >
            Annuler
          </Button>
          <Button
            onClick={submit}
            disabled={!contactId || !segmentId}
            loading={createMutation.isPending}
          >
            Abonner
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Contact" required>
          {contactId ? (
            <Card className="flex items-center justify-between gap-2 p-2">
              <span className="text-sm">
                {contactsQuery.data?.items.find((c) => c.idContact === contactId)?.nomComplet}
              </span>
              <button
                onClick={() => setContactId(null)}
                className="text-xs text-brand-700 hover:underline"
              >
                Changer
              </button>
            </Card>
          ) : (
            <div className="space-y-2">
              <Input
                placeholder="Rechercher par nom, email…"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
              />
              {contactSearch && contactsQuery.data ? (
                <div className="max-h-40 overflow-y-auto rounded-md border border-ink-200">
                  {contactsQuery.data.items.length === 0 ? (
                    <p className="p-2 text-xs text-ink-500">Aucun résultat</p>
                  ) : (
                    contactsQuery.data.items.map((c) => (
                      <button
                        key={c.idContact}
                        onClick={() => {
                          setContactId(c.idContact);
                          setEmailUtilise(c.emailPrincipal ?? '');
                          setContactSearch('');
                        }}
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-ink-100"
                      >
                        <div className="font-medium">{c.nomComplet || '(sans nom)'}</div>
                        <div className="text-xs text-ink-500">{c.emailPrincipal ?? '—'}</div>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          )}
        </FormField>

        <FormField label="Segment Sendy" required>
          <Select value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
            <option value="">— Choisir —</option>
            {segmentsQuery.data?.items.map((s) => (
              <option key={s.idSegment} value={s.idSegment}>
                {s.nomSegment}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          label="Email utilisé"
          hint="Par défaut : l'email principal du contact"
        >
          <Input
            type="email"
            value={emailUtilise}
            onChange={(e) => setEmailUtilise(e.target.value)}
          />
        </FormField>

        <FormField label="Source de l'abonnement">
          <Input
            value={sourceSync}
            onChange={(e) => setSourceSync(e.target.value)}
            placeholder="Formulaire, import, manuel…"
          />
        </FormField>
      </div>
    </Modal>
  );
}
