import { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useOrganisationsList, useOrganisation } from '@/hooks/useOrganisations';
import { QuickCreateOrganisationModal } from './QuickCreateOrganisationModal';

interface OrganisationPickerProps {
  value: number | undefined;
  onChange: (id: number | undefined) => void;
  placeholder?: string;
  noAutoFocus?: boolean;
}

/**
 * Sélecteur d'organisation avec recherche full-text et création rapide. Pendant
 * de [[ContactPicker]] pour les organisations — remplace les Select natifs.
 */
export function OrganisationPicker({
  value,
  onChange,
  placeholder = 'Rechercher une organisation…',
  noAutoFocus,
}: OrganisationPickerProps) {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const selectedQuery = useOrganisation(value);
  const selected = selectedQuery.data?.organisation;

  const searchQuery = useOrganisationsList({
    q: search || undefined,
    pageSize: 10,
  });

  const items = searchQuery.data?.items ?? [];

  useEffect(() => {
    if (value && selectedQuery.isError) onChange(undefined);
  }, [value, selectedQuery.isError, onChange]);

  if (value && selected) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm">
        <div className="min-w-0">
          <div className="truncate font-medium text-ink-900">
            {selected.nomOrganisation || '(sans nom)'}
          </div>
          {selected.ville || selected.typeOrganisation ? (
            <div className="truncate text-xs text-ink-500">
              {[selected.typeOrganisation, selected.ville].filter(Boolean).join(' · ')}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="shrink-0 rounded p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
          aria-label="Retirer l'organisation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (value && selectedQuery.isLoading) {
    return (
      <div className="rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm text-ink-400">
        Chargement…
      </div>
    );
  }

  return (
    <>
      <div className="space-y-1.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input
            autoFocus={!noAutoFocus}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="pl-8"
          />
        </div>

        {search ? (
          <div className="overflow-hidden rounded-md border border-ink-200 bg-surface shadow-sm">
            <ul className="max-h-56 overflow-y-auto">
              {searchQuery.isLoading ? (
                <li className="px-3 py-2 text-xs text-ink-400">Recherche…</li>
              ) : items.length === 0 ? (
                <li className="px-3 py-2 text-xs text-ink-500">Aucune organisation trouvée</li>
              ) : (
                items.map((o) => (
                  <li key={o.idOrganisation}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(o.idOrganisation);
                        setSearch('');
                      }}
                      className="block w-full px-3 py-2 text-left transition-colors hover:bg-ink-50"
                    >
                      <div className="text-sm font-medium text-ink-900">
                        {o.nomOrganisation || '(sans nom)'}
                      </div>
                      <div className="text-xs text-ink-500">
                        {[o.typeOrganisation, o.ville].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="flex w-full items-center gap-2 border-t border-ink-200 px-3 py-2 text-left text-sm font-medium text-brand-700 transition-colors hover:bg-brand-50"
            >
              <Plus className="h-4 w-4" />
              Créer « {search} »
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouvelle organisation
          </button>
        )}
      </div>

      <QuickCreateOrganisationModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(organisation) => {
          onChange(organisation.idOrganisation);
          setSearch('');
        }}
      />
    </>
  );
}
