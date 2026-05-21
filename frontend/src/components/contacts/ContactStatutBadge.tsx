import { Badge } from '@/components/ui/Badge';
import type { CategorieContact, StatutContact } from '@/types/api';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

const STATUT_TONE: Record<StatutContact, Tone> = {
  actif: 'success',
  inactif: 'neutral',
  a_qualifier: 'warning',
  archive: 'danger',
};

export const STATUT_LABEL: Record<StatutContact, string> = {
  actif: 'Actif',
  inactif: 'Inactif',
  a_qualifier: 'À qualifier',
  archive: 'Archivé',
};

export const STATUT_VALUES: StatutContact[] = ['actif', 'inactif', 'a_qualifier', 'archive'];

export function ContactStatutBadge({ statut }: { statut: StatutContact }) {
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}

const CATEGORIE_TONE: Record<CategorieContact, Tone> = {
  pro: 'brand',
  ami: 'success',
  famille: 'info',
  gaming: 'warning',
  autre: 'neutral',
};

export const CATEGORIE_LABEL: Record<CategorieContact, string> = {
  pro: 'Pro',
  ami: 'Ami',
  famille: 'Famille',
  gaming: 'Gaming',
  autre: 'Autre',
};

export const CATEGORIE_VALUES: CategorieContact[] = ['pro', 'ami', 'famille', 'gaming', 'autre'];

export function ContactCategorieBadge({ categorie }: { categorie: CategorieContact }) {
  return <Badge tone={CATEGORIE_TONE[categorie]}>{CATEGORIE_LABEL[categorie]}</Badge>;
}
