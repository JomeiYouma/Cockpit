import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { evenementsApi } from '@/api/evenements';
import { formatDate } from '@/lib/format';

interface Props {
  projetId: number;
}

export function ProjetEvenementsSection({ projetId }: Props) {
  const query = useQuery({
    queryKey: ['projet', projetId, 'evenements'],
    queryFn: () => evenementsApi.list({ projetPrincipal: projetId, pageSize: 100 }),
  });

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">
          Événements{' '}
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
          icon={<Calendar className="h-8 w-8" />}
          title="Aucun événement"
          description="Les événements associés à ce projet apparaîtront ici."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((e) => (
            <li key={e.idEvenement} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <Link
                  to={`/evenements/${e.idEvenement}`}
                  className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                >
                  {e.nomEvenement}
                </Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                  {e.dateDebut ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(e.dateDebut)}
                      {e.dateFin && e.dateFin !== e.dateDebut
                        ? ` → ${formatDate(e.dateFin)}`
                        : ''}
                    </span>
                  ) : null}
                  {e.lieu || e.ville ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {[e.lieu, e.ville].filter(Boolean).join(', ')}
                    </span>
                  ) : null}
                </div>
              </div>
              {e.typeEvenement ? <Badge tone="neutral">{e.typeEvenement}</Badge> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
