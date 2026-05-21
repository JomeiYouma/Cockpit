import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import {
  CATEGORIE_LABEL,
  CATEGORIE_VALUES,
  STATUT_LABEL,
  STATUT_VALUES,
} from './ContactStatutBadge';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import type { CategorieContact, StatutContact } from '@/types/api';

export interface ContactsFilterState {
  q: string;
  categorie: CategorieContact | '';
  statutContact: StatutContact | '';
  organisationPrincipale: string;
  actif: 'true' | 'false' | 'all';
}

export const INITIAL_FILTERS: ContactsFilterState = {
  q: '',
  categorie: '',
  statutContact: '',
  organisationPrincipale: '',
  actif: 'true',
};

interface Props {
  value: ContactsFilterState;
  onChange: (next: ContactsFilterState) => void;
}

export function ContactFilters({ value, onChange }: Props) {
  const orgsQuery = useOrganisationsForSelect();
  const set = <K extends keyof ContactsFilterState>(k: K, v: ContactsFilterState[K]) =>
    onChange({ ...value, [k]: v });

  const hasFilters =
    value.q !== '' ||
    value.categorie !== '' ||
    value.statutContact !== '' ||
    value.organisationPrincipale !== '' ||
    value.actif !== 'true';

  return (
    <div className="card-base flex flex-wrap items-end gap-3 p-3">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input
          placeholder="Rechercher un nom, email…"
          className="pl-9"
          value={value.q}
          onChange={(e) => set('q', e.target.value)}
        />
      </div>

      <div className="min-w-[150px]">
        <Select
          value={value.categorie}
          onChange={(e) => set('categorie', e.target.value as CategorieContact | '')}
        >
          <option value="">Toutes catégories</option>
          {CATEGORIE_VALUES.map((c) => (
            <option key={c} value={c}>
              {CATEGORIE_LABEL[c]}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[180px]">
        <Select
          value={value.statutContact}
          onChange={(e) => set('statutContact', e.target.value as StatutContact | '')}
        >
          <option value="">Tous les statuts</option>
          {STATUT_VALUES.map((s) => (
            <option key={s} value={s}>
              {STATUT_LABEL[s]}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[180px]">
        <Select
          value={value.organisationPrincipale}
          onChange={(e) => set('organisationPrincipale', e.target.value)}
          disabled={orgsQuery.isLoading}
        >
          <option value="">Toutes les organisations</option>
          {orgsQuery.data?.items.map((o) => (
            <option key={o.idOrganisation} value={o.idOrganisation}>
              {o.nomOrganisation}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[140px]">
        <Select value={value.actif} onChange={(e) => set('actif', e.target.value as 'true' | 'false' | 'all')}>
          <option value="true">Actifs uniquement</option>
          <option value="false">Désactivés</option>
          <option value="all">Tous</option>
        </Select>
      </div>

      {hasFilters ? (
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<X className="h-4 w-4" />}
          onClick={() => onChange(INITIAL_FILTERS)}
        >
          Réinitialiser
        </Button>
      ) : null}
    </div>
  );
}
