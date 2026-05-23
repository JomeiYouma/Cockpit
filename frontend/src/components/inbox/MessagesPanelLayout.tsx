import { type ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { cn } from '@/lib/cn';

interface MessagesPanelLayoutProps<T> {
  unread: number;
  /** Bandeau d'état (« non configuré », « QR à scanner », « connecté »…). */
  statusBanner: ReactNode;
  /** Si false, on cache la liste (typiquement quand non connecté). */
  showList: boolean;
  itemsLoading: boolean;
  items: T[];
  getKey: (item: T) => number;
  isUnread: (item: T) => boolean;
  renderRow: (item: T) => ReactNode;
  onMarkRead: (item: T) => void;
  onMarkAllRead: () => void;
  markAllPending: boolean;
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyDescription: string;
}

/**
 * Layout commun aux onglets « non-mail » de l'Inbox (Discord, WhatsApp…) :
 * bouton « Tout marquer lu » + bandeau status + liste avec pastille de
 * non-lu et bouton individuel de marquage par item.
 */
export function MessagesPanelLayout<T>({
  unread,
  statusBanner,
  showList,
  itemsLoading,
  items,
  getKey,
  isUnread,
  renderRow,
  onMarkRead,
  onMarkAllRead,
  markAllPending,
  emptyIcon,
  emptyTitle,
  emptyDescription,
}: MessagesPanelLayoutProps<T>) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 overflow-y-auto pb-4">
      {unread > 0 ? (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={onMarkAllRead}
            loading={markAllPending}
          >
            Tout marquer lu
          </Button>
        </div>
      ) : null}

      {statusBanner}

      {showList ? (
        <Card className="space-y-1 p-2">
          {itemsLoading ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={emptyIcon}
              title={emptyTitle}
              description={emptyDescription}
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {items.map((item) => {
                const unreadItem = isUnread(item);
                return (
                  <li
                    key={getKey(item)}
                    className={cn(
                      'flex items-start gap-2 px-2 py-2.5',
                      unreadItem && 'bg-brand-50/50',
                    )}
                  >
                    {unreadItem ? (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                    ) : (
                      <span className="mt-1.5 h-2 w-2 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">{renderRow(item)}</div>
                    {unreadItem ? (
                      <button
                        onClick={() => onMarkRead(item)}
                        className="shrink-0 rounded p-1 text-ink-400 hover:bg-ink-200 hover:text-ink-700"
                        title="Marquer lu"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
