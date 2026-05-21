import { Badge } from '@/components/ui/Badge';
import type { TypeOrganisation } from '@/types/api';

export const TYPE_LABEL: Record<TypeOrganisation, string> = {
  association: 'Association',
  collectivite: 'Collectivité',
  etablissement_public: 'Établissement public',
  universite_ecole: 'Université / École',
  laboratoire: 'Laboratoire',
  entreprise: 'Entreprise',
  fondation: 'Fondation',
  media: 'Média',
  festival_lieu_culturel: 'Festival / Lieu culturel',
  reseau: 'Réseau',
  autre: 'Autre',
};

export const TYPE_VALUES: TypeOrganisation[] = [
  'association',
  'collectivite',
  'etablissement_public',
  'universite_ecole',
  'laboratoire',
  'entreprise',
  'fondation',
  'media',
  'festival_lieu_culturel',
  'reseau',
  'autre',
];

export function OrganisationTypeBadge({ type }: { type: TypeOrganisation | null }) {
  if (!type) return <span className="text-ink-400">—</span>;
  return <Badge tone="neutral">{TYPE_LABEL[type]}</Badge>;
}
