import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, type, lang, placeholder, ...props }, ref) => {
    // Force the French locale on date/datetime/time inputs so that the native
    // Chrome/Edge picker shows DD/MM/YYYY (instead of the OS format). The HTML
    // value stays ISO 8601 (YYYY-MM-DD), as required by the spec; only the
    // display changes. Firefox/Safari follow the OS and ignore this
    // attribute, so the effect is limited.
    const isTemporalInput =
      type === 'date' || type === 'datetime-local' || type === 'time' || type === 'month' || type === 'week';
    const effectiveLang = lang ?? (isTemporalInput ? 'fr-FR' : undefined);
    const effectivePlaceholder =
      placeholder ?? (type === 'date' ? 'jj/mm/aaaa' : undefined);

    return (
      <input
        ref={ref}
        type={type}
        lang={effectiveLang}
        placeholder={effectivePlaceholder}
        className={cn(
          'block h-10 w-full rounded-md border bg-surface px-3 text-sm text-ink-900 placeholder:text-ink-400',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-0',
          'disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500',
          invalid
            ? 'border-red-400 focus-visible:ring-red-400'
            : 'border-ink-300 focus-visible:border-brand-500',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';
