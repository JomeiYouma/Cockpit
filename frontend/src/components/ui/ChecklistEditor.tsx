import { useRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Éditeur Notion-style : arbre de cases à cocher imbriquées.
 * Stockage : Markdown GFM (`- [ ] item` / `- [x] item`, indentation 2 espaces).
 *
 * Interactions :
 *  - Enter : nouvelle ligne au même niveau
 *  - Tab : indenter (+1 niveau, max 4)
 *  - Shift+Tab : désindenter
 *  - Backspace sur ligne vide : supprimer la ligne (et focus la précédente)
 *  - Clic sur la case : toggle x
 *
 * Le markdown reste lisible/éditable hors UI (Notion, VS Code, GitHub).
 */

const INDENT = '  '; // 2 spaces
const MAX_LEVEL = 4;

interface Item {
  level: number;
  done: boolean;
  text: string;
}

function parse(md: string): Item[] {
  if (!md) return [];
  const lines = md.split(/\r?\n/);
  const items: Item[] = [];
  for (const line of lines) {
    const m = line.match(/^( *)- \[( |x|X)\] ?(.*)$/);
    if (!m) continue;
    const [, indent, mark, text] = m;
    const level = Math.min(Math.floor(indent!.length / 2), MAX_LEVEL);
    items.push({ level, done: mark!.toLowerCase() === 'x', text: text ?? '' });
  }
  return items;
}

function serialize(items: Item[]): string {
  return items
    .map((it) => `${INDENT.repeat(it.level)}- [${it.done ? 'x' : ' '}] ${it.text}`)
    .join('\n');
}

interface Props {
  value: string;
  onChange: (md: string) => void;
  placeholder?: string;
}

export function ChecklistEditor({ value, onChange, placeholder }: Props) {
  const items = parse(value);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const update = (next: Item[], focusIdx?: number) => {
    onChange(serialize(next));
    if (focusIdx !== undefined) {
      // Focus à la frame suivante, après que React ait rendu
      requestAnimationFrame(() => {
        const el = inputRefs.current[focusIdx];
        if (el) {
          el.focus();
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      });
    }
  };

  const setText = (i: number, text: string) => {
    const next = items.slice();
    next[i] = { ...next[i]!, text };
    update(next);
  };

  const toggleDone = (i: number) => {
    const next = items.slice();
    next[i] = { ...next[i]!, done: !next[i]!.done };
    update(next);
  };

  const insertAfter = (i: number, level: number) => {
    const next = items.slice();
    next.splice(i + 1, 0, { level, done: false, text: '' });
    update(next, i + 1);
  };

  const removeAt = (i: number) => {
    const next = items.slice();
    next.splice(i, 1);
    update(next, Math.max(0, i - 1));
  };

  const indent = (i: number, delta: 1 | -1) => {
    const next = items.slice();
    const cur = next[i]!;
    const newLevel = Math.min(MAX_LEVEL, Math.max(0, cur.level + delta));
    if (newLevel === cur.level) return;
    next[i] = { ...cur, level: newLevel };
    update(next, i);
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      insertAfter(i, items[i]!.level);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      indent(i, e.shiftKey ? -1 : 1);
    } else if (e.key === 'Backspace' && items[i]!.text === '') {
      e.preventDefault();
      if (items.length === 1) {
        // Garde une ligne vide minimum si on veut, ou drop tout
        update([]);
      } else {
        removeAt(i);
      }
    }
  };

  const addFirst = () => {
    update([{ level: 0, done: false, text: '' }], 0);
  };

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-ink-300 bg-ink-50 px-3 py-4 text-sm">
        <p className="text-ink-500">{placeholder ?? 'Aucune sous-tâche pour l\'instant.'}</p>
        <button
          type="button"
          onClick={addFirst}
          className="mt-2 text-xs font-medium text-brand-700 hover:underline"
        >
          + Ajouter une première ligne
        </button>
      </div>
    );
  }

  return (
    <ul className="space-y-1 rounded-md border border-ink-200 bg-surface p-2">
      {items.map((it, i) => (
        <li
          key={i}
          className="flex items-start gap-2"
          style={{ paddingLeft: `${it.level * 1.25}rem` }}
        >
          <button
            type="button"
            onClick={() => toggleDone(i)}
            aria-label={it.done ? 'Décocher' : 'Cocher'}
            className={cn(
              'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
              it.done
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-ink-300 bg-surface hover:border-brand-500',
            )}
          >
            {it.done ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
          </button>
          <input
            ref={(el) => (inputRefs.current[i] = el)}
            value={it.text}
            onChange={(e) => setText(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            placeholder="Sous-tâche…"
            className={cn(
              'flex-1 border-0 bg-transparent p-0 text-sm focus:outline-none focus:ring-0',
              it.done && 'text-ink-400 line-through',
            )}
          />
        </li>
      ))}
    </ul>
  );
}
