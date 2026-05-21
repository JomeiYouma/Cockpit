import { Badge } from '@/components/ui/Badge';
import type { StatutSubscription } from '@/api/mailing';

const TONE: Record<StatutSubscription, 'neutral' | 'info' | 'success' | 'danger' | 'warning'> = {
  a_synchroniser: 'warning',
  synchronise: 'success',
  desinscrit: 'neutral',
  erreur: 'danger',
  bloque: 'danger',
};

export const STATUT_LABEL: Record<StatutSubscription, string> = {
  a_synchroniser: 'À synchroniser',
  synchronise: 'Synchronisé',
  desinscrit: 'Désinscrit',
  erreur: 'Erreur',
  bloque: 'Bloqué',
};

export const STATUT_VALUES: StatutSubscription[] = [
  'a_synchroniser',
  'synchronise',
  'desinscrit',
  'erreur',
  'bloque',
];

export function SubscriptionStatusBadge({ statut }: { statut: StatutSubscription }) {
  return <Badge tone={TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}
