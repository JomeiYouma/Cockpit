import { cn } from '@/lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-ink-200', className)} />;
}

export function FullScreenLoading() {
  return (
    <div className="flex h-full min-h-[200px] items-center justify-center">
      <div className="flex flex-col items-center gap-2 text-ink-500">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-300 border-t-brand-500" />
        <p className="text-sm">Chargement…</p>
      </div>
    </div>
  );
}
