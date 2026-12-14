import { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useContactsList, useContact } from '@/hooks/useContacts';
import { QuickCreateContactModal } from './QuickCreateContactModal';

interface ContactPickerProps {
  value: number | undefined;
  onChange: (id: number | undefined) => void;
  /** Default e-mail offered to the "+ Nouveau contact" modal (from an e-mail, etc.). */
  defaultEmail?: string;
  defaultPrenom?: string;
  defaultNom?: string;
  /**
   * Organisation pre-attached to the contact created through the quick-create
   * modal. Lets the parent (e.g. InteractionForm) pass its current context so
   * that a contact created from an e-mail is directly linked to the
   * organisation already selected in the form.
   */
  defaultOrganisationId?: number;
  placeholder?: string;
  /** Disables the initial autofocus on the search input. */
  noAutoFocus?: boolean;
}

/**
 * Contact picker with full-text search (name, e-mail…) and on-the-fly quick
 * creation. Replaces the former "contact ID" inputs, which required knowing
 * the numeric identifier.
 */
export function ContactPicker({
  value,
  onChange,
  defaultEmail,
  defaultPrenom,
  defaultNom,
  defaultOrganisationId,
  placeholder = 'Rechercher (nom, email)…',
  noAutoFocus,
}: ContactPickerProps) {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // When value is set but the contact is not cached, fetch it to display
  // its name (case: editing an existing entity).
  const selectedQuery = useContact(value);
  const selected = selectedQuery.data?.contact;

  // List filtered by the search.
  const searchQuery = useContactsList({
    q: search || undefined,
    pageSize: 10,
  });

  const items = searchQuery.data?.items ?? [];
  const isEmail = /\S+@\S+\.\S+/.test(search);

  // If the selected value disappears (edit cancelled), reset.
  useEffect(() => {
    if (value && selectedQuery.isError) onChange(undefined);
  }, [value, selectedQuery.isError, onChange]);

  if (value && selected) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm">
        <div className="min-w-0">
          <div className="truncate font-medium text-ink-900">
            {selected.nomComplet || '(sans nom)'}
          </div>
          {selected.emailPrincipal ? (
            <div className="truncate text-xs text-ink-500">{selected.emailPrincipal}</div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="shrink-0 rounded p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
          aria-label="Retirer le contact"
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
                <li className="px-3 py-2 text-xs text-ink-500">Aucun contact trouvé</li>
              ) : (
                items.map((c) => (
                  <li key={c.idContact}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(c.idContact);
                        setSearch('');
                      }}
                      className="block w-full px-3 py-2 text-left transition-colors hover:bg-ink-50"
                    >
                      <div className="text-sm font-medium text-ink-900">
                        {c.nomComplet || '(sans nom)'}
                      </div>
                      <div className="text-xs text-ink-500">
                        {c.emailPrincipal ?? '—'}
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
            Nouveau contact
          </button>
        )}
      </div>

      <QuickCreateContactModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(contact) => {
          onChange(contact.idContact);
          setSearch('');
        }}
        defaultPrenom={defaultPrenom}
        defaultNom={defaultNom}
        defaultEmail={
          // If the user typed an e-mail in the search, prefill it.
          // Otherwise use defaultEmail (typically from an e-mail).
          isEmail ? search : defaultEmail
        }
        defaultOrganisationId={defaultOrganisationId}
      />
    </>
  );
}
