import { Badge } from '@/components/ui/Badge';
import type { TypeOrganisation } from '@/types/api';

export const TYPE_LABEL: Record<TypeOrganisation, string> = {
  entreprise: 'Entreprise',
  agence: 'Agence',
  freelance: 'Freelance',
  asso: 'Asso',
  collectivite: 'Collectivité',
  equipe_gaming: 'Équipe gaming',
  autre: 'Autre',
};

export const TYPE_VALUES: TypeOrganisation[] = [
  'entreprise',
  'agence',
  'freelance',
  'asso',
  'collectivite',
  'equipe_gaming',
  'autre',
];

export function OrganisationTypeBadge({ type }: { type: TypeOrganisation | null }) {
  if (!type) return <span className="text-ink-400">—</span>;
  return <Badge tone="neutral">{TYPE_LABEL[type]}</Badge>;
}
