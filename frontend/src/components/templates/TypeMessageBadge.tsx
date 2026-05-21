import { Badge } from '@/components/ui/Badge';
import type { TypeMessage } from '@/api/templates';

export const TYPE_LABEL: Record<TypeMessage, string> = {
  presentation_projet: 'Présentation projet',
  envoi_dossier: 'Envoi dossier',
  remerciement_post_evenement: 'Remerciement post-événement',
  proposition_visio: 'Proposition visio',
  relance_simple: 'Relance',
  suivi_partenariat: 'Suivi partenariat',
  envoi_ressources: 'Envoi ressources',
  reponse_institutionnelle: 'Réponse institutionnelle',
};

export const TYPE_VALUES: TypeMessage[] = [
  'presentation_projet',
  'envoi_dossier',
  'remerciement_post_evenement',
  'proposition_visio',
  'relance_simple',
  'suivi_partenariat',
  'envoi_ressources',
  'reponse_institutionnelle',
];

export function TypeMessageBadge({ type }: { type: TypeMessage }) {
  return <Badge tone="neutral">{TYPE_LABEL[type]}</Badge>;
}
