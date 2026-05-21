import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, AlertTriangle } from 'lucide-react';
import { useActionsList } from '@/hooks/useActions';
import { useMe } from '@/hooks/useAuth';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Action } from '@/types/api';

export function NotificationsBell() {
  const { data: me } = useMe();
  const userId = me?.user?.idUser;
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const query = useActionsList(
    userId
      ? { responsable: userId, statutAction: 'a_faire', pageSize: 20 }
      : undefined,
  );

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!userId) return null;

  const actions = query.data?.items ?? [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueCount = actions.filter(
    (a) => a.dateEcheance && a.dateEcheance < todayStr,
  ).length;
  const total = query.data?.total ?? 0;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-600 hover:bg-ink-100 hover:text-ink-900"
        aria-label={`${total} action(s) à faire${overdueCount > 0 ? `, dont ${overdueCount} en retard` : ''}`}
      >
        <Bell className="h-5 w-5" />
        {total > 0 ? (
          <span
            className={cn(
              'absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white',
              overdueCount > 0 ? 'bg-red-500' : 'bg-brand-600',
            )}
          >
            {total > 99 ? '99+' : total}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-30 mt-2 w-80 overflow-hidden rounded-md border border-ink-200 bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-ink-200 px-3 py-2">
            <div className="text-sm font-semibold text-ink-900">Mes actions à faire</div>
            <Link
              to={`/actions?responsable=${userId}`}
              onClick={() => setOpen(false)}
              className="text-xs text-brand-700 hover:underline"
            >
              Tout voir
            </Link>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {query.isLoading ? (
              <div className="p-4 text-sm text-ink-500">Chargement…</div>
            ) : actions.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-500">
                Aucune action en attente — beau travail !
              </div>
            ) : (
              <ul className="divide-y divide-ink-100">
                {actions.map((a) => (
                  <NotificationItem key={a.idAction} action={a} onClick={() => setOpen(false)} />
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NotificationItem({ action, onClick }: { action: Action; onClick: () => void }) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const isOverdue = action.dateEcheance !== null && action.dateEcheance < todayStr;
  return (
    <li>
      <Link
        to="/actions"
        onClick={onClick}
        className="flex items-start gap-2 px-3 py-2.5 transition-colors hover:bg-ink-50"
      >
        {isOverdue ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
        ) : (
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-ink-900">{action.titreAction}</div>
          {action.dateEcheance ? (
            <div className={cn('text-xs', isOverdue ? 'text-red-600' : 'text-ink-500')}>
              Échéance : {formatDate(action.dateEcheance)}
              {isOverdue ? ' (en retard)' : ''}
            </div>
          ) : (
            <div className="text-xs text-ink-400">Sans échéance</div>
          )}
        </div>
      </Link>
    </li>
  );
}
