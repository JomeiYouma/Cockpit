import { Badge } from '@/components/ui/Badge';
import type { StatutContact } from '@/types/api';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

const STATUT_TONE: Record<StatutContact, Tone> = {
  nouveau: 'info',
  a_qualifier: 'warning',
  qualifie: 'neutral',
  partenaire_en_discussion: 'info',
  partenaire_actif: 'success',
  client_commanditaire: 'brand',
  financeur: 'brand',
  presse: 'neutral',
  chercheur: 'neutral',
  intervenant: 'neutral',
  alumni: 'neutral',
  inactif: 'danger',
};

export const STATUT_LABEL: Record<StatutContact, string> = {
  nouveau: 'Nouveau',
  a_qualifier: 'À qualifier',
  qualifie: 'Qualifié',
  partenaire_en_discussion: 'En discussion',
  partenaire_actif: 'Partenaire actif',
  client_commanditaire: 'Client / commanditaire',
  financeur: 'Financeur',
  presse: 'Presse',
  chercheur: 'Chercheur',
  intervenant: 'Intervenant',
  alumni: 'Alumni',
  inactif: 'Inactif',
};

export const STATUT_VALUES: StatutContact[] = [
  'nouveau',
  'a_qualifier',
  'qualifie',
  'partenaire_en_discussion',
  'partenaire_actif',
  'client_commanditaire',
  'financeur',
  'presse',
  'chercheur',
  'intervenant',
  'alumni',
  'inactif',
];

export function ContactStatutBadge({ statut }: { statut: StatutContact }) {
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}
