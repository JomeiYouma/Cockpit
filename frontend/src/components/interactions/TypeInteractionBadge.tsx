import { Badge } from '@/components/ui/Badge';
import type { TypeInteraction, CanalInteraction } from '@/types/api';

export const TYPE_LABEL: Record<TypeInteraction, string> = {
  mail_envoye: 'Mail envoyé',
  mail_recu: 'Mail reçu',
  appel: 'Appel',
  visio: 'Visio',
  rencontre: 'Rencontre',
  message: 'Message',
  autre: 'Autre',
};

export const TYPE_VALUES: TypeInteraction[] = [
  'mail_envoye',
  'mail_recu',
  'appel',
  'visio',
  'rencontre',
  'message',
  'autre',
];

export const CANAL_LABEL: Record<CanalInteraction, string> = {
  email: 'Email',
  telephone: 'Téléphone',
  visio: 'Visio',
  presentiel: 'Présentiel',
  message: 'Message',
  autre: 'Autre',
};

export const CANAL_VALUES: CanalInteraction[] = [
  'email',
  'telephone',
  'visio',
  'presentiel',
  'message',
  'autre',
];

export function TypeInteractionBadge({ type }: { type: TypeInteraction }) {
  return <Badge tone="neutral">{TYPE_LABEL[type]}</Badge>;
}
