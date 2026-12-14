import { Link } from 'react-router-dom';
import { AlertCircle, Mail, Star, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError } from '@/api/client';
import type { EmailThread } from '@/api/gmail';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

interface ThreadListProps {
  threads: EmailThread[];
  loading: boolean;
  error: unknown;
  selectedId: number | null;
  showAccount: boolean;
  onSelect: (id: number) => void;
}

/**
 * Left-hand column of the inbox: paginated list of threads with subject,
 * snippet, account and optional link to the associated contact. Handles 3
 * states: loading (skeletons), error (with a reconnect hint), empty (empty state).
 */
export function ThreadList({
  threads,
  loading,
  error,
  selectedId,
  showAccount,
  onSelect,
}: ThreadListProps) {
  if (loading) {
    return (
      <div className="card-base space-y-2 overflow-y-auto p-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    const isApi = error instanceof ApiError;
    const needsReconnect =
      isApi &&
      ((error as ApiError).status === 403 ||
        /refresh|scope|token/i.test((error as ApiError).message));
    return (
      <div className="card-base p-4">
        <EmptyState
          icon={<AlertCircle className="h-8 w-8 text-red-500" />}
          title={needsReconnect ? 'Compte à reconnecter' : "Impossible de charger l'inbox"}
          description={
            needsReconnect
              ? 'Un compte Gmail doit être reconnecté (autorisation expirée).'
              : isApi
                ? (error as ApiError).message
                : 'Erreur'
          }
          action={
            needsReconnect ? (
              <Link to="/parametres/comptes">
                <Button size="sm">Gérer les comptes</Button>
              </Link>
            ) : undefined
          }
        />
      </div>
    );
  }
  if (threads.length === 0) {
    return (
      <div className="card-base p-4">
        <EmptyState
          icon={<Mail className="h-8 w-8" />}
          title="Aucun message"
          description="Rien dans cette catégorie. Clique sur Sync pour rafraîchir."
        />
      </div>
    );
  }

  return (
    <ul className="card-base divide-y divide-ink-200 overflow-y-auto">
      {threads.map((t) => (
        <li key={t.idThread}>
          <button
            onClick={() => onSelect(t.idThread)}
            className={cn(
              'block w-full px-3 py-3 text-left transition-colors',
              selectedId === t.idThread ? 'bg-brand-50' : 'hover:bg-ink-50',
              !t.lu && 'font-medium',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 truncate text-sm text-ink-900">
                {!t.lu ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                ) : (
                  <span className="h-2 w-2 shrink-0" />
                )}
                {t.important ? (
                  <Star
                    className="h-3.5 w-3.5 shrink-0 text-amber-500"
                    fill="currentColor"
                  />
                ) : null}
                <span className="truncate">{t.subject || '(sans sujet)'}</span>
              </div>
              {t.nbMessages > 1 ? <Badge tone="neutral">{t.nbMessages}</Badge> : null}
            </div>
            <div className="mt-1 truncate text-xs text-ink-500">{t.snippet ?? '—'}</div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-400">
              <span className="truncate">
                {showAccount ? `${t.accountEmail} · ` : ''}
                {t.dateDernier ? formatDateTime(t.dateDernier) : ''}
              </span>
              {t.contactAssocie ? (
                <Link
                  to={`/contacts/${t.contactAssocie}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex shrink-0 items-center gap-1 text-brand-700 hover:underline"
                >
                  <User className="h-3 w-3" />
                  Contact
                </Link>
              ) : null}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
