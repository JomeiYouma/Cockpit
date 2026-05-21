import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Mail, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { TemplateForm } from '@/components/templates/TemplateForm';
import { TYPE_LABEL, TYPE_VALUES, TypeMessageBadge } from '@/components/templates/TypeMessageBadge';
import {
  useCreateTemplate,
  useDeactivateTemplate,
  useTemplatesList,
  useUpdateTemplate,
} from '@/hooks/useTemplates';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import type { TemplateEmail, TypeMessage } from '@/api/templates';

const PAGE_SIZE = 25;

export function TemplatesListPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [typeMessage, setTypeMessage] = useState<TypeMessage | ''>('');
  const [actif, setActif] = useState<'true' | 'false' | 'all'>('true');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<TemplateEmail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateEmail | null>(null);

  const query = useTemplatesList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    typeMessage: (typeMessage || undefined) as TypeMessage | undefined,
    actif: actif === 'all' ? 'all' : actif === 'true',
  });

  const createMutation = useCreateTemplate();
  const updateMutation = useUpdateTemplate();
  const deactivateMutation = useDeactivateTemplate();

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(
        input as Parameters<typeof createMutation.mutateAsync>[0],
      );
      toast.success('Template créé');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idTemplate, patch: input });
      toast.success('Template mis à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    try {
      await deactivateMutation.mutateAsync(deleteTarget.idTemplate);
      toast.success('Template désactivé');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Désactivation impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<TemplateEmail>[] = [
    {
      key: 'nom',
      header: 'Template',
      cell: (t) => (
        <div>
          <div className="font-medium text-ink-900">{t.nomTemplate}</div>
          <div className="mt-0.5 line-clamp-1 text-xs text-ink-500">{t.objetEmail}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (t) => <TypeMessageBadge type={t.typeMessage} />,
    },
    {
      key: 'actif',
      header: 'État',
      cell: (t) =>
        t.actif ? (
          <Badge tone="success">Actif</Badge>
        ) : (
          <Badge tone="danger">Désactivé</Badge>
        ),
    },
    {
      key: 'actions',
      header: '',
      width: '120px',
      cell: (t) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/composer?template=${t.idTemplate}`);
            }}
            className="rounded p-1 text-ink-400 hover:bg-brand-50 hover:text-brand-700"
            aria-label="Composer un mail"
            title="Composer un mail depuis ce template"
          >
            <Mail className="h-4 w-4" />
          </button>
          {t.actif ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDeleteTarget(t);
              }}
              className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
              aria-label="Désactiver"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Templates emails</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} template${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouveau template
        </Button>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Rechercher un nom, objet…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[200px]">
          <Select
            value={typeMessage}
            onChange={(e) => {
              setTypeMessage(e.target.value as TypeMessage | '');
              setPage(1);
            }}
          >
            <option value="">Tous les types</option>
            {TYPE_VALUES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-[140px]">
          <Select value={actif} onChange={(e) => setActif(e.target.value as 'true' | 'false' | 'all')}>
            <option value="true">Actifs uniquement</option>
            <option value="false">Désactivés</option>
            <option value="all">Tous</option>
          </Select>
        </div>
      </div>

      <DataTable<TemplateEmail>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(t) => t.idTemplate}
        onRowClick={(t) => setEditing(t)}
        emptyState={
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="Aucun template"
            description="Crée des templates pour gagner du temps sur les emails récurrents."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer le premier template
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau template"
        size="xl"
      >
        <TemplateForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer le template"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer le template"
        size="xl"
      >
        {editing ? (
          <TemplateForm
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
        title="Désactiver ce template ?"
        description="Le template ne sera plus proposé dans la composition d'email mais reste en base."
        confirmLabel="Désactiver"
        tone="danger"
        loading={deactivateMutation.isPending}
      />

      <div className="rounded-md border border-brand-200 bg-brand-50 p-4 text-sm text-ink-700">
        <strong className="text-brand-700">Composer un mail :</strong> sur la ligne d'un
        template, clique sur l'icône <Mail className="inline h-3.5 w-3.5" /> pour ouvrir la
        page de composition (rendu en direct + envoi Gmail).
      </div>
    </div>
  );
}
