import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Badge } from './Badge';

export interface Tab {
  key: string;
  label: string;
  badge?: number;
  icon?: ReactNode;
}

interface TabsProps {
  tabs: Tab[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}

export function Tabs({ tabs, active, onChange, className }: TabsProps) {
  return (
    <div role="tablist" className={cn('flex gap-1 border-b border-ink-200', className)}>
      {tabs.map((t) => {
        const isActive = t.key === active;
        return (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(t.key)}
            className={cn(
              'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors',
              isActive
                ? 'border-brand-600 text-brand-700 font-medium'
                : 'border-transparent text-ink-500 hover:text-ink-800',
            )}
          >
            {t.icon}
            {t.label}
            {t.badge !== undefined ? (
              <Badge tone={isActive ? 'brand' : 'neutral'}>{t.badge}</Badge>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
