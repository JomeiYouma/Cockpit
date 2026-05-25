import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SyncIndicatorProps {
  /** Affiché à côté du spinner (ex: "Sync Google…"). */
  label: string;
  /** Classes additionnelles pour positionner le pill (ex: ml-2). */
  className?: string;
}

/**
 * Pill compact « ⟳ Sync … » utilisé pour signaler qu'une source secondaire
 * (typiquement Google Calendar / Gmail) est encore en chargement, alors que
 * l'UI principale a déjà été rendue avec les données locales (Cockpit).
 * Évite l'écran blanc de plusieurs secondes quand Google est lent.
 */
export function SyncIndicator({ label, className }: SyncIndicatorProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-medium text-ink-600',
        className,
      )}
    >
      <Loader2 className="h-3 w-3 animate-spin" />
      {label}
    </span>
  );
}
