import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { TYPE_LABEL, TYPE_VALUES } from './OrganisationTypeBadge';
import type { TypeOrganisation } from '@/types/api';

export interface OrganisationsFilterState {
  q: string;
  typeOrganisation: TypeOrganisation | '';
  actif: 'true' | 'false' | 'all';
}

export const INITIAL_FILTERS: OrganisationsFilterState = {
  q: '',
  typeOrganisation: '',
  actif: 'true',
};

interface Props {
  value: OrganisationsFilterState;
  onChange: (next: OrganisationsFilterState) => void;
}

export function OrganisationFilters({ value, onChange }: Props) {
  const set = <K extends keyof OrganisationsFilterState>(
    k: K,
    v: OrganisationsFilterState[K],
  ) => onChange({ ...value, [k]: v });

  const hasFilters =
    value.q !== '' || value.typeOrganisation !== '' || value.actif !== 'true';

  return (
    <div className="card-base flex flex-wrap items-end gap-3 p-3">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input
          placeholder="Rechercher un nom, ville…"
          className="pl-9"
          value={value.q}
          onChange={(e) => set('q', e.target.value)}
        />
      </div>

      <div className="min-w-[200px]">
        <Select
          value={value.typeOrganisation}
          onChange={(e) =>
            set('typeOrganisation', e.target.value as TypeOrganisation | '')
          }
        >
          <option value="">Tous les types</option>
          {TYPE_VALUES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[140px]">
        <Select
          value={value.actif}
          onChange={(e) => set('actif', e.target.value as 'true' | 'false' | 'all')}
        >
          <option value="true">Actives uniquement</option>
          <option value="false">Désactivées</option>
          <option value="all">Toutes</option>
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
