import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { Badge } from '@/components/ui/Badge';
import { useInteractionsList } from '@/hooks/useInteractions';
import { TypeInteractionBadge } from '@/components/interactions/TypeInteractionBadge';
import { formatDateTime } from '@/lib/format';
import type { TypeInteraction } from '@/api/interactions';

export function ContactInteractionsTab({ contactId }: { contactId: number }) {
  const query = useInteractionsList({ contactPrincipal: contactId, pageSize: 50 });

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!query.data?.items.length) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-8 w-8" />}
        title="Aucune interaction"
        description="Pour logguer un échange avec ce contact, va dans Interactions et choisis-le comme contact principal."
        action={
          <Link to="/interactions" className="text-sm text-brand-700 hover:underline">
            Aller aux interactions →
          </Link>
        }
      />
    );
  }

  return (
    <ul className="divide-y divide-ink-200">
      {query.data.items.map((i) => (
        <li key={i.idInteraction} className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <TypeInteractionBadge type={i.typeInteraction as TypeInteraction} />
              <span className="text-xs text-ink-500">
                {formatDateTime(i.dateInteraction)}
              </span>
            </div>
            <div className="mt-1 text-sm font-medium text-ink-900">{i.titreInteraction}</div>
            {i.resume ? (
              <p className="mt-1 line-clamp-2 text-xs text-ink-600">{i.resume}</p>
            ) : null}
            {i.suiteADonner ? (
              <div className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">
                <strong>Suite à donner :</strong> {i.suiteADonner}
              </div>
            ) : null}
          </div>
          {!i.actionGeneree && i.suiteADonner ? (
            <Badge tone="warning">Action à générer</Badge>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
