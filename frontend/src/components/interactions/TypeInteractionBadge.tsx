import { Badge } from '@/components/ui/Badge';
import type { TypeInteraction, CanalInteraction } from '@/api/interactions';

export const TYPE_LABEL: Record<TypeInteraction, string> = {
  rencontre_evenement: 'Rencontre événement',
  mail_envoye: 'Mail envoyé',
  mail_recu: 'Mail reçu',
  appel: 'Appel',
  visio: 'Visio',
  reunion_physique: 'Réunion',
  envoi_dossier: 'Envoi dossier',
  relance: 'Relance',
  devis: 'Devis',
  proposition: 'Proposition',
  reponse_aap: 'Réponse AAP',
  mise_en_relation: 'Mise en relation',
  atelier: 'Atelier',
  conference: 'Conférence',
  autre: 'Autre',
};

export const TYPE_VALUES: TypeInteraction[] = [
  'rencontre_evenement',
  'mail_envoye',
  'mail_recu',
  'appel',
  'visio',
  'reunion_physique',
  'envoi_dossier',
  'relance',
  'devis',
  'proposition',
  'reponse_aap',
  'mise_en_relation',
  'atelier',
  'conference',
  'autre',
];

export const CANAL_LABEL: Record<CanalInteraction, string> = {
  email: 'Email',
  telephone: 'Téléphone',
  visio: 'Visio',
  presentiel: 'Présentiel',
  formulaire: 'Formulaire',
  autre: 'Autre',
};

export const CANAL_VALUES: CanalInteraction[] = [
  'email',
  'telephone',
  'visio',
  'presentiel',
  'formulaire',
  'autre',
];

export function TypeInteractionBadge({ type }: { type: TypeInteraction }) {
  return <Badge tone="neutral">{TYPE_LABEL[type]}</Badge>;
}
