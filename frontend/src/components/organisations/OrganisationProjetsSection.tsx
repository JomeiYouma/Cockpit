import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FolderKanban } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { organisationsApi } from '@/api/organisations';
import { ORGA_PROJET_TYPE_LABEL } from '@/components/projets/AttachOrganisationModal';
import type { TypeRelationOrganisationProjet } from '@/types/api';

interface Props {
  organisationId: number;
}

export function OrganisationProjetsSection({ organisationId }: Props) {
  const query = useQuery({
    queryKey: ['organisation', organisationId, 'projets'],
    queryFn: () => organisationsApi.listProjets(organisationId),
  });

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">
          Projets{' '}
          {!query.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-8 w-8" />}
          title="Aucun projet rattaché"
          description="Rattache l'organisation à un projet depuis la fiche projet."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((link) => (
            <li
              key={link.idOrganisationProjet}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="min-w-0">
                <Link
                  to={`/projets/${link.projet.idProjet}`}
                  className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                >
                  {link.projet.nomProjet}
                </Link>
                <div className="mt-0.5 text-xs text-ink-500">
                  {[
                    link.projet.codeProjet,
                    link.typeRelation
                      ? (ORGA_PROJET_TYPE_LABEL[
                          link.typeRelation as TypeRelationOrganisationProjet
                        ] ?? link.typeRelation)
                      : null,
                    link.statutRelation,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              {!link.projet.actif ? <Badge tone="danger">Archivé</Badge> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
