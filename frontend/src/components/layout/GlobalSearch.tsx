import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Users,
  Building2,
  FolderKanban,
  CheckSquare,
  Calendar,
  FileText,
  Mail,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/api/client';
import { cn } from '@/lib/cn';

interface SearchResults {
  contacts: { idContact: number; nomComplet: string; emailPrincipal: string | null }[];
  organisations: {
    idOrganisation: number;
    nomOrganisation: string;
    typeOrganisation: string | null;
  }[];
  projets: { idProjet: number; nomProjet: string; codeProjet: string }[];
  taches: { idTache: number; titreTache: string; statutTache: string }[];
  evenements: { idEvenement: number; nomEvenement: string; dateDebut: string | null }[];
  documents: { idDocument: number; nom: string; categorie: string | null }[];
  emails: { idThread: number; subject: string | null; accountEmail: string }[];
}

type HitKind =
  | 'contact'
  | 'organisation'
  | 'projet'
  | 'tache'
  | 'evenement'
  | 'document'
  | 'email';

interface Hit {
  kind: HitKind;
  id: number;
  label: string;
  sub: string | null;
}

function flatten(data: SearchResults | undefined): Hit[] {
  if (!data) return [];
  return [
    ...data.contacts.map<Hit>((c) => ({
      kind: 'contact',
      id: c.idContact,
      label: c.nomComplet,
      sub: c.emailPrincipal,
    })),
    ...data.organisations.map<Hit>((o) => ({
      kind: 'organisation',
      id: o.idOrganisation,
      label: o.nomOrganisation,
      sub: o.typeOrganisation,
    })),
    ...data.projets.map<Hit>((p) => ({
      kind: 'projet',
      id: p.idProjet,
      label: p.nomProjet,
      sub: p.codeProjet,
    })),
    ...data.taches.map<Hit>((t) => ({
      kind: 'tache',
      id: t.idTache,
      label: t.titreTache,
      sub: t.statutTache,
    })),
    ...data.evenements.map<Hit>((e) => ({
      kind: 'evenement',
      id: e.idEvenement,
      label: e.nomEvenement,
      sub: e.dateDebut,
    })),
    ...data.documents.map<Hit>((d) => ({
      kind: 'document',
      id: d.idDocument,
      label: d.nom,
      sub: d.categorie,
    })),
    ...data.emails.map<Hit>((m) => ({
      kind: 'email',
      id: m.idThread,
      label: m.subject || '(sans sujet)',
      sub: m.accountEmail,
    })),
  ];
}

function pathFor(hit: Hit): string {
  switch (hit.kind) {
    case 'contact':
      return `/contacts/${hit.id}`;
    case 'organisation':
      return `/organisations/${hit.id}`;
    case 'projet':
      return `/projets/${hit.id}`;
    case 'tache':
      return '/taches';
    case 'evenement':
      return `/evenements/${hit.id}`;
    case 'document':
      return '/documents';
    case 'email':
      return '/inbox';
  }
}

const KIND_META: Record<HitKind, { label: string; icon: typeof Users }> = {
  contact: { label: 'Contact', icon: Users },
  organisation: { label: 'Organisation', icon: Building2 },
  projet: { label: 'Projet', icon: FolderKanban },
  tache: { label: 'Tâche', icon: CheckSquare },
  evenement: { label: 'Événement', icon: Calendar },
  document: { label: 'Document', icon: FileText },
  email: { label: 'Email', icon: Mail },
};

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQ('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const trimmed = q.trim();
  const query = useQuery({
    queryKey: ['search', trimmed],
    queryFn: () => apiGet<SearchResults>('/api/search', { q: trimmed }),
    enabled: trimmed.length >= 2,
    staleTime: 30_000,
  });
  const hits = flatten(query.data);

  const handleSelect = (hit: Hit) => {
    navigate(pathFor(hit));
    setOpen(false);
  };

  const handleKeyDown = (e: ReactKeyboardEvent) => {
    if (hits.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = hits[activeIndex];
      if (hit) handleSelect(hit);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-md border border-ink-200 bg-surface px-3 py-1.5 text-sm text-ink-500 hover:bg-ink-50 hover:text-ink-700 md:flex"
        aria-label="Recherche globale"
      >
        <Search className="h-4 w-4" />
        <span>Rechercher…</span>
        <kbd className="ml-2 rounded border border-ink-200 bg-ink-50 px-1.5 py-0.5 font-mono text-[10px] text-ink-500">
          Ctrl+K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-40 flex items-start justify-center bg-black/30 pt-[15vh]"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-lg border border-ink-200 bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-ink-200 px-3">
              <Search className="h-4 w-4 text-ink-400" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Chercher partout : contacts, projets, tâches, mails, documents…"
                className="flex-1 bg-transparent py-3 text-sm text-ink-900 outline-none placeholder:text-ink-400"
              />
              <kbd className="rounded border border-ink-200 bg-ink-50 px-1.5 py-0.5 font-mono text-[10px] text-ink-500">
                Esc
              </kbd>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {trimmed.length < 2 ? (
                <div className="p-6 text-center text-sm text-ink-400">
                  Tape au moins 2 caractères…
                </div>
              ) : query.isLoading ? (
                <div className="p-6 text-center text-sm text-ink-500">Recherche…</div>
              ) : hits.length === 0 ? (
                <div className="p-6 text-center text-sm text-ink-500">
                  Aucun résultat pour « {trimmed} »
                </div>
              ) : (
                <ul className="py-1">
                  {hits.map((hit, idx) => {
                    const meta = KIND_META[hit.kind];
                    const Icon = meta.icon;
                    return (
                      <li key={`${hit.kind}-${hit.id}`}>
                        <button
                          type="button"
                          onClick={() => handleSelect(hit)}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={cn(
                            'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                            idx === activeIndex ? 'bg-brand-50 text-brand-900' : 'hover:bg-ink-50',
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-ink-500" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-ink-900">
                              {hit.label}
                            </div>
                            {hit.sub ? (
                              <div className="truncate text-xs text-ink-500">{hit.sub}</div>
                            ) : null}
                          </div>
                          <span className="text-[10px] uppercase tracking-wide text-ink-400">
                            {meta.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-ink-200 bg-ink-50 px-3 py-1.5 text-[11px] text-ink-500">
              <span>
                <kbd className="rounded border border-ink-200 bg-surface px-1">↑↓</kbd> naviguer ·{' '}
                <kbd className="rounded border border-ink-200 bg-surface px-1">⏎</kbd> ouvrir
              </span>
              <span>Ctrl+K</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
