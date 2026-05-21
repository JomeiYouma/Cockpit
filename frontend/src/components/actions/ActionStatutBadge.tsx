import { Badge } from '@/components/ui/Badge';
import type { StatutAction } from '@/types/api';
import type { TypeAction } from '@/api/actions';

const STATUT_TONE: Record<StatutAction, 'neutral' | 'info' | 'success' | 'danger'> = {
  a_faire: 'info',
  en_cours: 'neutral',
  fait: 'success',
  annule: 'danger',
};

export const STATUT_LABEL: Record<StatutAction, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  fait: 'Fait',
  annule: 'Annulé',
};

export const STATUT_VALUES: StatutAction[] = ['a_faire', 'en_cours', 'fait', 'annule'];

export const TYPE_ACTION_LABEL: Record<TypeAction, string> = {
  envoyer_documentation: 'Envoyer documentation',
  relancer: 'Relancer',
  proposer_visio: 'Proposer visio',
  envoyer_devis: 'Envoyer devis',
  envoyer_convention: 'Envoyer convention',
  transmettre_cr: 'Transmettre CR',
  demander_retour: 'Demander retour',
  ajouter_newsletter: 'Ajouter newsletter',
  planifier_reunion: 'Planifier réunion',
  mise_en_relation: 'Mise en relation',
  autre: 'Autre',
};

export const TYPE_ACTION_VALUES: TypeAction[] = [
  'envoyer_documentation',
  'relancer',
  'proposer_visio',
  'envoyer_devis',
  'envoyer_convention',
  'transmettre_cr',
  'demander_retour',
  'ajouter_newsletter',
  'planifier_reunion',
  'mise_en_relation',
  'autre',
];

export function ActionStatutBadge({ statut }: { statut: StatutAction }) {
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}
