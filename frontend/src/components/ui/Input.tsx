import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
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
  ),
);
Input.displayName = 'Input';
