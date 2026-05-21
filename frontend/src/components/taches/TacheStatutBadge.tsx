import { Badge } from '@/components/ui/Badge';
import type { StatutTache, TypeTache } from '@/types/api';

const STATUT_TONE: Record<StatutTache, 'neutral' | 'info' | 'success' | 'danger'> = {
  a_faire: 'info',
  en_cours: 'neutral',
  fait: 'success',
  annule: 'danger',
};

export const STATUT_LABEL: Record<StatutTache, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  fait: 'Fait',
  annule: 'Annulé',
};

export const STATUT_VALUES: StatutTache[] = ['a_faire', 'en_cours', 'fait', 'annule'];

export const TYPE_TACHE_LABEL: Record<TypeTache, string> = {
  relancer: 'Relancer',
  envoyer_document: 'Envoyer document',
  planifier_reunion: 'Planifier réunion',
  suivre: 'Suivre',
  decision_a_prendre: 'Décision à prendre',
  autre: 'Autre',
};

export const TYPE_TACHE_VALUES: TypeTache[] = [
  'relancer',
  'envoyer_document',
  'planifier_reunion',
  'suivre',
  'decision_a_prendre',
  'autre',
];

export function TacheStatutBadge({ statut }: { statut: StatutTache }) {
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}
