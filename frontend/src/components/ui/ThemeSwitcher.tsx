import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { THEMES, type Theme } from '@/lib/theme';
import { cn } from '@/lib/cn';

const META: Record<Theme, { label: string; icon: typeof Sun }> = {
  white: { label: 'Clair', icon: Sun },
  dark: { label: 'Sombre', icon: Moon },
};

export function ThemeSwitcher() {
  const [theme, setTheme] = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Thème de l'interface"
      className="inline-flex items-center gap-0.5 rounded-md border border-ink-200 bg-surface p-0.5"
    >
      {THEMES.map((t) => {
        const { label, icon: Icon } = META[t];
        const active = theme === t;
        return (
          <button
            key={t}
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(t)}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded transition-colors',
              active
                ? 'bg-brand-500 text-white'
                : 'text-ink-500 hover:bg-ink-100 hover:text-ink-700',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
