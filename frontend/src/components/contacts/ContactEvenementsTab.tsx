import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { contactsApi } from '@/api/contacts';
import { formatDate } from '@/lib/format';

export function ContactEvenementsTab({ contactId }: { contactId: number }) {
  const query = useQuery({
    queryKey: ['contact', contactId, 'evenements'],
    queryFn: () => contactsApi.listEvenements(contactId),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  const items = query.data?.items ?? [];
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Calendar className="h-8 w-8" />}
        title="Aucun événement"
        description="Rattache ce contact à un événement depuis la fiche événement."
      />
    );
  }

  return (
    <ul className="divide-y divide-ink-200">
      {items.map((link) => (
        <li
          key={link.idEvenementContact}
          className="flex items-start justify-between gap-3 py-3"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/evenements/${link.evenement.idEvenement}`}
                className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
              >
                {link.evenement.nomEvenement}
              </Link>
              {link.evenement.typeEvenement ? (
                <Badge tone="neutral">{link.evenement.typeEvenement}</Badge>
              ) : null}
              {link.role ? <Badge tone="brand">{link.role}</Badge> : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-ink-500">
              {link.evenement.dateDebut ? (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(link.evenement.dateDebut)}
                  {link.evenement.dateFin && link.evenement.dateFin !== link.evenement.dateDebut
                    ? ` → ${formatDate(link.evenement.dateFin)}`
                    : ''}
                </span>
              ) : null}
              {link.evenement.lieu || link.evenement.ville ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {[link.evenement.lieu, link.evenement.ville].filter(Boolean).join(', ')}
                </span>
              ) : null}
            </div>
            {link.notes ? (
              <p className="mt-1 text-xs text-ink-600">{link.notes}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
