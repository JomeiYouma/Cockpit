import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, MessageSquare, UserPlus } from 'lucide-react';
import {
  useActionsCetteSemaine,
  useActionsEnRetard,
  useContactsAQualifier,
  useInteractionsRecentes,
} from '@/hooks/useVues';
import { Card, CardDescription, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { Badge } from '@/components/ui/Badge';
import { useMe } from '@/hooks/useAuth';

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  count: number | undefined;
  isLoading: boolean;
  to: string;
  tone?: 'neutral' | 'brand' | 'warning' | 'danger';
}

function KpiCard({ icon, label, count, isLoading, to, tone = 'neutral' }: KpiCardProps) {
  const toneRing: Record<NonNullable<KpiCardProps['tone']>, string> = {
    neutral: 'text-ink-500',
    brand: 'text-brand-600',
    warning: 'text-amber-600',
    danger: 'text-red-600',
  };
  return (
    <Link to={to} className="block">
      <Card className="transition-shadow hover:shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <CardDescription className="mb-2">{label}</CardDescription>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-3xl font-bold text-ink-900">{count ?? 0}</div>
            )}
          </div>
          <div className={`${toneRing[tone]}`}>{icon}</div>
        </div>
      </Card>
    </Link>
  );
}

export function DashboardPage() {
  const { data: me } = useMe();

  const aQualifier = useContactsAQualifier({ pageSize: 1 });
  const cetteSemaine = useActionsCetteSemaine({ pageSize: 1 });
  const enRetard = useActionsEnRetard({ pageSize: 1 });
  const interactions = useInteractionsRecentes({ pageSize: 5, jours: 30 });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">
          Bonjour {me?.user?.nomComplet?.split(' ')[0] ?? '👋'}
        </h1>
        <p className="text-sm text-ink-500">
          Vue d'ensemble de ton activité CRM. Les KPI ci-dessous sont cliquables.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<UserPlus className="h-6 w-6" />}
          label="Contacts à qualifier"
          count={aQualifier.data?.total}
          isLoading={aQualifier.isLoading}
          to="/vues/contacts-a-qualifier"
          tone="brand"
        />
        <KpiCard
          icon={<CalendarDays className="h-6 w-6" />}
          label="Actions cette semaine"
          count={cetteSemaine.data?.total}
          isLoading={cetteSemaine.isLoading}
          to="/vues/actions-cette-semaine"
        />
        <KpiCard
          icon={<AlertTriangle className="h-6 w-6" />}
          label="Actions en retard"
          count={enRetard.data?.total}
          isLoading={enRetard.isLoading}
          to="/vues/actions-en-retard"
          tone="danger"
        />
        <KpiCard
          icon={<MessageSquare className="h-6 w-6" />}
          label="Interactions (30j)"
          count={interactions.data?.total}
          isLoading={interactions.isLoading}
          to="/interactions"
        />
      </div>

      <Card>
        <CardTitle className="mb-4">Interactions récentes</CardTitle>
        {interactions.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : interactions.data?.items.length ? (
          <ul className="divide-y divide-ink-100">
            {interactions.data.items.map((i) => (
              <li key={i.idInteraction} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-ink-900">
                    {i.titreInteraction}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-ink-500">
                    {i.resume ?? 'Pas de résumé'}
                  </div>
                </div>
                <Badge tone="neutral" className="shrink-0">
                  {i.typeInteraction.replaceAll('_', ' ')}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">
            Aucune interaction sur les 30 derniers jours. Crée-en une pour démarrer.
          </p>
        )}
      </Card>
    </div>
  );
}
