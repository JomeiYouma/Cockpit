import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';

/** Raccourcis de navigation : `g` puis une lettre. */
const NAV: Record<string, { to: string; label: string }> = {
  d: { to: '/', label: 'Tableau de bord' },
  i: { to: '/inbox', label: 'Inbox' },
  k: { to: '/calendrier', label: 'Calendrier' },
  c: { to: '/contacts', label: 'Contacts' },
  o: { to: '/organisations', label: 'Organisations' },
  p: { to: '/projets', label: 'Projets' },
  t: { to: '/taches', label: 'Tâches' },
  e: { to: '/evenements', label: 'Événements' },
  f: { to: '/documents', label: 'Documents' },
};

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Raccourcis clavier globaux. `g` puis une lettre navigue ; `?` ouvre l'aide.
 * Cmd/Ctrl+K (recherche) est géré par GlobalSearch.
 */
export function KeyboardShortcuts() {
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const [pendingG, setPendingG] = useState(false);

  useEffect(() => {
    let gTimer: ReturnType<typeof setTimeout> | undefined;

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target)) return;

      if (pendingG) {
        const dest = NAV[e.key.toLowerCase()];
        setPendingG(false);
        if (gTimer) clearTimeout(gTimer);
        if (dest) {
          e.preventDefault();
          navigate(dest.to);
        }
        return;
      }

      if (e.key === 'g') {
        setPendingG(true);
        gTimer = setTimeout(() => setPendingG(false), 1200);
      } else if (e.key === '?') {
        e.preventDefault();
        setHelpOpen((v) => !v);
      } else if (e.key === 'Escape' && helpOpen) {
        setHelpOpen(false);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (gTimer) clearTimeout(gTimer);
    };
  }, [navigate, pendingG, helpOpen]);

  return (
    <>
      {pendingG ? (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-md bg-ink-900 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
          g … (puis une lettre pour naviguer)
        </div>
      ) : null}

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Raccourcis clavier"
        size="sm"
      >
        <div className="space-y-3 text-sm">
          <Row keys={['Ctrl', 'K']} label="Recherche globale" />
          <Row keys={['?']} label="Cette aide" />
          <div className="border-t border-ink-200 pt-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
              Navigation — g puis…
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {Object.entries(NAV).map(([key, { label }]) => (
                <Row key={key} keys={['g', key]} label={label} />
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}

function Row({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-700">{label}</span>
      <span className="flex items-center gap-1">
        {keys.map((k) => (
          <kbd
            key={k}
            className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 font-mono text-[11px] text-ink-600"
          >
            {k}
          </kbd>
        ))}
      </span>
    </div>
  );
}
