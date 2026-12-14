import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SyncIndicatorProps {
  /** Shown next to the spinner (e.g. "Sync Google…"). */
  label: string;
  /** Extra classes to position the pill (e.g. ml-2). */
  className?: string;
}

/**
 * Compact "⟳ Sync …" pill used to signal that a secondary source
 * (typically Google Calendar / Gmail) is still loading while the main UI has
 * already rendered with the local (Cockpit) data. Avoids a blank screen for
 * several seconds when Google is slow.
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
