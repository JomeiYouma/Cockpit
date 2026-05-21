import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import {
  useDetachOrganisationFromProjet,
  useProjetOrganisations,
} from '@/hooks/useProjetJunctions';
import {
  AttachOrganisationModal,
  ORGA_PROJET_TYPE_LABEL,
} from './AttachOrganisationModal';
import { toast } from '@/lib/toast';
import type { OrganisationProjetLink } from '@/api/projets';

interface Props {
  projetId: number;
}

export function ProjetOrganisationsSection({ projetId }: Props) {
  const query = useProjetOrganisations(projetId);
  const [attachOpen, setAttachOpen] = useState(false);
  const [detachTarget, setDetachTarget] = useState<OrganisationProjetLink | null>(null);
  const detachMutation = useDetachOrganisationFromProjet(projetId);

  const handleDetach = async () => {
    if (!detachTarget) return;
    try {
      await detachMutation.mutateAsync(detachTarget.idOrganisationProjet);
      toast.success('Organisation détachée');
      setDetachTarget(null);
    } catch (err) {
      toast.error('Détachement impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-900">
          Organisations rattachées{' '}
          {!query.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setAttachOpen(true)}
        >
          Rattacher une organisation
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-8 w-8" />}
          title="Aucune organisation rattachée"
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((link) => (
            <li
              key={link.idOrganisationProjet}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/organisations/${link.organisation.idOrganisation}`}
                    className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {link.organisation.nomOrganisation}
                  </Link>
                  {link.typeRelation ? (
                    <Badge tone="brand">
                      {ORGA_PROJET_TYPE_LABEL[link.typeRelation] ?? link.typeRelation}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-ink-500">
                  {[
                    link.organisation.ville,
                    link.organisation.pays,
                    link.statutRelation,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <button
                onClick={() => setDetachTarget(link)}
                className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Détacher"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <AttachOrganisationModal
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        projetId={projetId}
      />

      <ConfirmDialog
        open={detachTarget !== null}
        onClose={() => setDetachTarget(null)}
        onConfirm={handleDetach}
        title="Détacher cette organisation ?"
        description="L'organisation reste en base, seul le lien projet est supprimé."
        confirmLabel="Détacher"
        tone="danger"
        loading={detachMutation.isPending}
      />
    </Card>
  );
}
