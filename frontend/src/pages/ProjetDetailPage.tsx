import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, ExternalLink, Power, PowerOff } from 'lucide-react';
import { ProjetContactsSection } from '@/components/projets/ProjetContactsSection';
import { ProjetOrganisationsSection } from '@/components/projets/ProjetOrganisationsSection';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjetForm } from '@/components/projets/ProjetForm';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import {
  useDeactivateProjet,
  useProjet,
  useUpdateProjet,
} from '@/hooks/useProjets';
import { useUsersList } from '@/hooks/useUsers';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDate, formatDateTime } from '@/lib/format';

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

export function ProjetDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const query = useProjet(id);
  const projet = query.data?.projet;
  const usersQuery = useUsersList();
  const updateMutation = useUpdateProjet();
  const deactivateMutation = useDeactivateProjet();

  if (query.isLoading) return <FullScreenLoading />;
  if (query.isError || !projet) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="Projet introuvable"
          description={
            query.error instanceof ApiError ? query.error.message : 'Cette fiche n\'existe plus.'
          }
          action={
            <Button variant="secondary" onClick={() => navigate('/projets')}>
              Retour à la liste
            </Button>
          }
        />
      </div>
    );
  }

  const responsable = projet.responsableInterne
    ? usersQuery.data?.users.find((u) => u.idUser === projet.responsableInterne)
    : null;
  const coResponsable = projet.coResponsable
    ? usersQuery.data?.users.find((u) => u.idUser === projet.coResponsable)
    : null;

  const handleUpdate = async (input: Record<string, unknown>) => {
    try {
      await updateMutation.mutateAsync({ id: projet.idProjet, patch: input });
      toast.success('Projet mis à jour');
      setEditOpen(false);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDeactivate = async () => {
    try {
      await deactivateMutation.mutateAsync(projet.idProjet);
      toast.success('Projet désactivé');
      setConfirmOpen(false);
    } catch (err) {
      toast.error('Désactivation impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleReactivate = async () => {
    try {
      await updateMutation.mutateAsync({ id: projet.idProjet, patch: { actif: true } });
      toast.success('Projet réactivé');
    } catch (err) {
      toast.error('Réactivation impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to="/projets"
        className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour aux projets
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink-900">{projet.nomProjet}</h1>
            <Badge tone="neutral">{projet.codeProjet}</Badge>
            <PrioriteBadge priorite={projet.priorite} />
            {!projet.actif ? <Badge tone="danger">Désactivé</Badge> : null}
          </div>
          {projet.descriptionCourte ? (
            <p className="mt-2 max-w-2xl text-sm text-ink-600">
              {projet.descriptionCourte}
            </p>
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
          {projet.actif ? (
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
          <h3 className="text-sm font-semibold text-ink-900">Cadre du projet</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type" value={projet.typeProjet} />
            <Field label="Phase" value={projet.phaseProjet} />
            <Field label="Date de début" value={formatDate(projet.dateDebut)} />
            <Field label="Date de fin" value={formatDate(projet.dateFin)} />
            <Field
              label="Publics cibles"
              value={projet.publicsCibles}
            />
            <Field
              label="Lien dossier"
              value={
                projet.lienDossier ? (
                  <a
                    href={projet.lienDossier}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Ouvrir
                  </a>
                ) : null
              }
            />
          </div>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">Équipe</h3>
          <Field label="Responsable" value={responsable?.nomComplet} />
          <Field label="Co-responsable" value={coResponsable?.nomComplet} />
        </Card>
      </div>

      {projet.documentsReference ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-900">Documents de référence</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">
            {projet.documentsReference}
          </p>
        </Card>
      ) : null}

      <ProjetContactsSection projetId={projet.idProjet} />
      <ProjetOrganisationsSection projetId={projet.idProjet} />

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Éditer ${projet.nomProjet}`}
        size="lg"
      >
        <ProjetForm
          initial={projet}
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
        title="Désactiver ce projet ?"
        description={`${projet.nomProjet} sera marqué comme inactif. L'historique est conservé.`}
        confirmLabel="Désactiver"
        tone="danger"
        loading={deactivateMutation.isPending}
      />

      <div className="text-xs text-ink-400">
        Créé le {formatDateTime(projet.dateCreation)} · Modifié le{' '}
        {formatDateTime(projet.dateMaj)}
      </div>
    </div>
  );
}
