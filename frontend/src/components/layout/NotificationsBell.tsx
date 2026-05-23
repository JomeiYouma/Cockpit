import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Trash2 } from 'lucide-react';
import { notificationsApi, type Notification } from '@/api/notifications';
import { formatRelative } from '@/lib/format';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/cn';

export function NotificationsBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
    refetchInterval: 20_000,
  });

  // Pop un toast pour chaque nouvelle notif arrivée entre deux polls.
  // La première liste reçue après le mount sert de baseline (pas de toast
  // pour les notifs déjà présentes au démarrage de l'app).
  const seenIdsRef = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!query.data) return;
    const ids = new Set(query.data.items.map((n) => n.idNotification));
    if (seenIdsRef.current === null) {
      seenIdsRef.current = ids;
      return;
    }
    const newOnes = query.data.items.filter(
      (n) => !seenIdsRef.current!.has(n.idNotification),
    );
    for (const n of newOnes) {
      const isError = /_(failed|error)$/.test(n.type);
      if (isError) toast.error(n.titre, n.corps ?? undefined);
      else toast.success(n.titre, n.corps ?? undefined);
    }
    seenIdsRef.current = ids;
  }, [query.data]);

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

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

  const items = query.data?.items ?? [];
  const unread = query.data?.unread ?? 0;

  const handleOpen = (n: Notification) => {
    if (!n.lu) markReadMutation.mutate(n.idNotification);
    if (n.lien) navigate(n.lien);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-600 hover:bg-ink-100 hover:text-ink-900"
        aria-label={`${unread} notification(s) non lue(s)`}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-30 mt-2 w-96 overflow-hidden rounded-md border border-ink-200 bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-ink-200 px-3 py-2">
            <div className="text-sm font-semibold text-ink-900">Notifications</div>
            {unread > 0 ? (
              <button
                onClick={() => markAllMutation.mutate()}
                className="text-xs text-brand-700 hover:underline"
              >
                Tout marquer lu
              </button>
            ) : null}
          </div>
          <div className="max-h-[28rem] overflow-y-auto">
            {query.isLoading ? (
              <div className="p-4 text-sm text-ink-500">Chargement…</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-500">
                Aucune notification.
              </div>
            ) : (
              <ul className="divide-y divide-ink-100">
                {items.map((n) => (
                  <li
                    key={n.idNotification}
                    className={cn(
                      'group flex items-start gap-2 px-3 py-2.5 transition-colors hover:bg-ink-50',
                      !n.lu && 'bg-brand-50/50',
                    )}
                  >
                    {!n.lu ? (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                    ) : (
                      <span className="mt-1.5 h-2 w-2 shrink-0" />
                    )}
                    <button
                      onClick={() => handleOpen(n)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-sm font-medium text-ink-900">{n.titre}</div>
                      {n.corps ? (
                        <div className="mt-0.5 text-xs text-ink-600">{n.corps}</div>
                      ) : null}
                      <div className="mt-0.5 text-[11px] text-ink-400">
                        {formatRelative(n.dateCreation)}
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      {!n.lu ? (
                        <button
                          onClick={() => markReadMutation.mutate(n.idNotification)}
                          className="rounded p-1 text-ink-400 hover:bg-ink-200 hover:text-ink-700"
                          title="Marquer lu"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        onClick={() => deleteMutation.mutate(n.idNotification)}
                        className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                        title="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
