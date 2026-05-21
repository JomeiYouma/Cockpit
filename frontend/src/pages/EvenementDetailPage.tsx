import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Edit3, MapPin, Trash2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { EvenementForm } from '@/components/evenements/EvenementForm';
import { EvenementEquipeSection } from '@/components/evenements/EvenementEquipeSection';
import { useDeleteEvenement, useUpdateEvenement } from '@/hooks/useEvenements';
import { evenementsApi } from '@/api/evenements';
import { useProjet } from '@/hooks/useProjets';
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

export function EvenementDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const query = useQuery({
    queryKey: ['evenements', 'detail', id],
    queryFn: () => evenementsApi.getById(id!),
    enabled: id != null,
  });
  const evenement = query.data?.evenement;

  const projetQuery = useProjet(evenement?.projetPrincipal ?? null);
  const updateMutation = useUpdateEvenement();
  const deleteMutation = useDeleteEvenement();

  if (query.isLoading) return <FullScreenLoading />;
  if (query.isError || !evenement) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="Événement introuvable"
          description={
            query.error instanceof ApiError ? query.error.message : 'Cette fiche n\'existe plus.'
          }
          action={
            <Button variant="secondary" onClick={() => navigate('/evenements')}>
              Retour à la liste
            </Button>
          }
        />
      </div>
    );
  }

  const handleUpdate = async (input: Record<string, unknown>) => {
    try {
      await updateMutation.mutateAsync({ id: evenement.idEvenement, patch: input });
      toast.success('Événement mis à jour');
      setEditOpen(false);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(evenement.idEvenement);
      toast.success('Événement supprimé');
      navigate('/evenements');
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to="/evenements"
        className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour aux événements
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink-900">{evenement.nomEvenement}</h1>
            {evenement.typeEvenement ? (
              <Badge tone="neutral">{evenement.typeEvenement}</Badge>
            ) : null}
            {evenement.nombreContactsGeneres > 0 ? (
              <Badge tone="success">
                {evenement.nombreContactsGeneres} contact
                {evenement.nombreContactsGeneres > 1 ? 's' : ''}
              </Badge>
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-600">
            {evenement.dateDebut ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {formatDate(evenement.dateDebut)}
                {evenement.dateFin && evenement.dateFin !== evenement.dateDebut
                  ? ` → ${formatDate(evenement.dateFin)}`
                  : ''}
              </span>
            ) : null}
            {evenement.lieu || evenement.ville ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {[evenement.lieu, evenement.ville].filter(Boolean).join(', ')}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<Edit3 className="h-4 w-4" />}
            onClick={() => setEditOpen(true)}
          >
            Éditer
          </Button>
          <Button
            variant="danger"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setConfirmOpen(true)}
          >
            Supprimer
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 lg:col-span-2">
          <h3 className="text-sm font-semibold text-ink-900">Contexte</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Organisateur" value={evenement.organisateur} />
            <Field
              label="Projet"
              value={
                evenement.projetPrincipal ? (
                  projetQuery.data?.projet ? (
                    <Link
                      to={`/projets/${projetQuery.data.projet.idProjet}`}
                      className="text-brand-700 hover:underline"
                    >
                      {projetQuery.data.projet.nomProjet}
                    </Link>
                  ) : (
                    `#${evenement.projetPrincipal}`
                  )
                ) : null
              }
            />
          </div>
          {evenement.objectifAtelier21 ? (
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-ink-500">
                Objectif Atelier 21
              </div>
              <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-800">
                {evenement.objectifAtelier21}
              </p>
            </div>
          ) : null}
        </Card>

        <EvenementEquipeSection evenementId={evenement.idEvenement} />
      </div>

      {evenement.documentsAEnvoyer ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-900">Documents à envoyer</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">
            {evenement.documentsAEnvoyer}
          </p>
        </Card>
      ) : null}

      {evenement.bilanRapide ? (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink-900">Bilan rapide</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">{evenement.bilanRapide}</p>
        </Card>
      ) : null}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Éditer l'événement"
        size="lg"
      >
        <EvenementForm
          initial={evenement}
          loading={updateMutation.isPending}
          onCancel={() => setEditOpen(false)}
          onSubmit={handleUpdate}
          submitLabel="Enregistrer"
        />
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        title="Supprimer cet événement ?"
        description="L'historique est conservé dans l'audit log."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />

      <div className="text-xs text-ink-400">
        Créé le {formatDateTime(evenement.dateCreation)}
      </div>
    </div>
  );
}
