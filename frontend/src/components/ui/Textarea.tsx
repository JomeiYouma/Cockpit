import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid, rows = 4, ...props }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        'block w-full rounded-md border bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        'disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500',
        invalid
          ? 'border-red-400 focus-visible:ring-red-400'
          : 'border-ink-300 focus-visible:border-brand-500',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
