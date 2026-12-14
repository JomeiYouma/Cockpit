import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/cn';

interface Props {
  /** Markdown source. */
  children: string;
  /** Extra classes around the prose container. */
  className?: string;
}

/**
 * Markdown rendering with GFM support (tables, strikethrough, autolinks, task lists).
 * Deliberately minimal: no raw HTML, no extra syntax. Enough for notes and
 * task descriptions.
 */
export function MarkdownPreview({ children, className }: Props) {
  return (
    <div
      className={cn(
        'prose prose-sm max-w-none',
        'prose-headings:text-ink-900 prose-p:text-ink-800 prose-li:text-ink-800',
        'prose-strong:text-ink-900 prose-code:text-ink-900',
        'prose-a:text-brand-700 prose-a:no-underline hover:prose-a:underline',
        'prose-code:bg-ink-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded',
        'prose-code:before:content-none prose-code:after:content-none',
        'prose-pre:bg-ink-100 prose-pre:text-ink-900',
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children || '*(vide)*'}</ReactMarkdown>
    </div>
  );
}
