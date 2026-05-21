import { useSyncExternalStore } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { toastStore, type Toast, type ToastTone } from '@/lib/toast';
import { cn } from '@/lib/cn';

const TONE: Record<
  ToastTone,
  { icon: typeof CheckCircle2; container: string; iconColor: string }
> = {
  success: {
    icon: CheckCircle2,
    container: 'border-emerald-200 bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  error: {
    icon: XCircle,
    container: 'border-red-200 bg-red-50',
    iconColor: 'text-red-600',
  },
  info: {
    icon: Info,
    container: 'border-sky-200 bg-sky-50',
    iconColor: 'text-sky-600',
  },
};

function ToastItem({ t }: { t: Toast }) {
  const { icon: Icon, container, iconColor } = TONE[t.tone];
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex w-80 items-start gap-3 rounded-lg border p-3 shadow-card',
        container,
      )}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-ink-900">{t.title}</div>
        {t.description ? (
          <div className="mt-0.5 text-xs text-ink-700">{t.description}</div>
        ) : null}
      </div>
      <button
        onClick={() => toastStore.dismiss(t.id)}
        className="text-ink-400 hover:text-ink-700"
        aria-label="Fermer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useSyncExternalStore(
    toastStore.subscribe,
    toastStore.getSnapshot,
    toastStore.getSnapshot,
  );
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  );
}
