import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ContactCategorieBadge } from '@/components/contacts/ContactStatutBadge';
import { useContactsList } from '@/hooks/useContacts';

interface Props {
  organisationId: number;
}

export function OrganisationContactsSection({ organisationId }: Props) {
  const query = useContactsList({
    organisationPrincipale: organisationId,
    actif: 'all',
    pageSize: 100,
  });

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">
          Contacts rattachés{' '}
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
          icon={<Users className="h-8 w-8" />}
          title="Aucun contact"
          description="Les contacts dont l'organisation principale est celle-ci apparaîtront ici."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((c) => (
            <li key={c.idContact} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/contacts/${c.idContact}`}
                    className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {c.nomComplet || '(sans nom)'}
                  </Link>
                  <ContactCategorieBadge categorie={c.categorie} />
                  {c.sousCategorie ? <Badge tone="neutral">{c.sousCategorie}</Badge> : null}
                  {!c.actif ? <Badge tone="danger">Désactivé</Badge> : null}
                </div>
                <div className="mt-0.5 text-xs text-ink-500">
                  {[c.fonction, c.emailPrincipal].filter(Boolean).join(' · ') || '—'}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
