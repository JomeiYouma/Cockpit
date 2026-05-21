import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, ExternalLink, Power, PowerOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { OrganisationForm } from '@/components/organisations/OrganisationForm';
import { OrganisationTypeBadge } from '@/components/organisations/OrganisationTypeBadge';
import {
  useDeactivateOrganisation,
  useOrganisation,
  useUpdateOrganisation,
} from '@/hooks/useOrganisations';
import { useUsersList } from '@/hooks/useUsers';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-ink-500">
        {label}
      </div>
      <div className="mt-0.5 text-sm text-ink-900">
        {value ?? <span className="text-ink-400">—</span>}
      </div>
    </div>
  );
}

export function OrganisationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const query = useOrganisation(id);
  const org = query.data?.organisation;
  const usersQuery = useUsersList();
  const updateMutation = useUpdateOrganisation();
  const deactivateMutation = useDeactivateOrganisation();

  if (query.isLoading) return <FullScreenLoading />;
  if (query.isError || !org) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="Organisation introuvable"
          description={
            query.error instanceof ApiError
              ? query.error.message
              : "Cette fiche n'existe plus ou tu n'y as pas accès."
          }
          action={
            <Button variant="secondary" onClick={() => navigate('/organisations')}>
              Retour à la liste
            </Button>
          }
        />
      </div>
    );
  }

  const referent = org.referentInterne
    ? usersQuery.data?.users.find((u) => u.idUser === org.referentInterne)
    : null;

  const handleUpdate = async (input: Record<string, unknown>) => {
    try {
      await updateMutation.mutateAsync({ id: org.idOrganisation, patch: input });
      toast.success('Organisation mise à jour');
      setEditOpen(false);
    } catch (err) {
      toast.error(
        'Mise à jour impossible',
        err instanceof Error ? err.message : 'Erreur inconnue',
      );
    }
  };

  const handleDeactivate = async () => {
    try {
      await deactivateMutation.mutateAsync(org.idOrganisation);
      toast.success('Organisation désactivée');
      setConfirmOpen(false);
    } catch (err) {
      toast.error(
        'Désactivation impossible',
        err instanceof Error ? err.message : 'Erreur inconnue',
      );
    }
  };

  const handleReactivate = async () => {
    try {
      await updateMutation.mutateAsync({
        id: org.idOrganisation,
        patch: { actif: true },
      });
      toast.success('Organisation réactivée');
    } catch (err) {
      toast.error(
        'Réactivation impossible',
        err instanceof Error ? err.message : 'Erreur inconnue',
      );
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to="/organisations"
        className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour aux organisations
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink-900">{org.nomOrganisation}</h1>
            <OrganisationTypeBadge type={org.typeOrganisation} />
            {!org.actif ? <Badge tone="danger">Désactivée</Badge> : null}
          </div>
          {org.statutRelation ? (
            <p className="mt-1 text-sm text-ink-500">{org.statutRelation}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<Edit3 className="h-4 w-4" />}
            onClick={() => setEditOpen(true)}
          >
            Éditer
          </Button>
          {org.actif ? (
            <Button
              variant="danger"
              leftIcon={<PowerOff className="h-4 w-4" />}
              onClick={() => setConfirmOpen(true)}
            >
              Désactiver
            </Button>
          ) : (
            <Button
              variant="primary"
              leftIcon={<Power className="h-4 w-4" />}
              onClick={handleReactivate}
              loading={updateMutation.isPending}
            >
              Réactiver
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 lg:col-span-2">
          <h3 className="text-sm font-semibold text-ink-900">Coordonnées</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Site web"
              value={
                org.siteWeb ? (
                  <a
                    href={org.siteWeb}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {org.siteWeb.replace(/^https?:\/\//, '')}
                  </a>
                ) : null
              }
            />
            <Field label="Territoire" value={org.territoire} />
            <Field label="Ville" value={org.ville} />
            <Field label="Pays" value={org.pays} />
          </div>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">Suivi</h3>
          <Field label="Référent interne" value={referent?.nomComplet} />
          <Field label="Statut de relation" value={org.statutRelation} />
          <Field label="Potentiel" value={org.potentielCollaboration} />
        </Card>
      </div>

      {org.description ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-900">Description</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">{org.description}</p>
        </Card>
      ) : null}

      {org.notes ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-900">Notes internes</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">{org.notes}</p>
        </Card>
      ) : null}

      <Card>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-900">
            Contacts · Projets · Interactions
          </h3>
          <Badge tone="neutral">À venir</Badge>
        </div>
        <p className="mt-2 text-sm text-ink-500">
          Les listes de contacts rattachés, projets et interactions liés à cette
          organisation arriveront prochainement.
        </p>
      </Card>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Éditer ${org.nomOrganisation}`}
        size="lg"
      >
        <OrganisationForm
          initial={org}
          loading={updateMutation.isPending}
          onCancel={() => setEditOpen(false)}
          onSubmit={handleUpdate}
          submitLabel="Enregistrer les modifications"
        />
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDeactivate}
        title="Désactiver cette organisation ?"
        description={`${org.nomOrganisation} sera marquée comme inactive. L'historique est conservé.`}
        confirmLabel="Désactiver"
        tone="danger"
        loading={deactivateMutation.isPending}
      />

      <div className="text-xs text-ink-400">
        Créée le {formatDateTime(org.dateCreation)} · Modifiée le{' '}
        {formatDateTime(org.dateMaj)}
      </div>
    </div>
  );
}
