import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/cn';

interface TabButtonProps {
  active: boolean;
  count: number;
  label: string;
  icon?: ReactNode;
  onClick: () => void;
}

/** Onglet interne (Inbox, Newsletter, Discord, etc.) avec pastille unread. */
export function TabButton({ active, count, label, icon, onClick }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors',
        active
          ? 'border-brand-600 font-medium text-brand-700'
          : 'border-transparent text-ink-500 hover:text-ink-800',
      )}
    >
      {icon}
      {label}
      {count > 0 ? (
        <span
          className={cn(
            'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-semibold',
            active ? 'bg-brand-600 text-white' : 'bg-ink-200 text-ink-600',
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

interface ExternalTabButtonProps {
  label: string;
  icon: ReactNode;
  href: string;
}

/** Onglet « ouvre la messagerie externe » (LinkedIn, Instagram). */
export function ExternalTabButton({ label, icon, href }: ExternalTabButtonProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Ouvre la messagerie dans un nouvel onglet — pas d'inbox unifiée pour ce service."
      className="flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm text-ink-500 transition-colors hover:text-ink-800"
    >
      {icon}
      {label}
      <ExternalLink className="h-3 w-3 text-ink-400" />
    </a>
  );
}
