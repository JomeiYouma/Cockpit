import { Badge } from '@/components/ui/Badge';

export type Priorite = 'basse' | 'moyenne' | 'haute' | 'critique';

export const PRIORITE_LABEL: Record<Priorite, string> = {
  basse: 'Basse',
  moyenne: 'Moyenne',
  haute: 'Haute',
  critique: 'Critique',
};

const PRIORITE_TONE: Record<Priorite, 'neutral' | 'info' | 'warning' | 'danger'> = {
  basse: 'neutral',
  moyenne: 'info',
  haute: 'warning',
  critique: 'danger',
};

export const PRIORITE_VALUES: Priorite[] = ['basse', 'moyenne', 'haute', 'critique'];

export function PrioriteBadge({ priorite }: { priorite: Priorite | null }) {
  if (!priorite) return <span className="text-ink-400">—</span>;
  return <Badge tone={PRIORITE_TONE[priorite]}>{PRIORITE_LABEL[priorite]}</Badge>;
}
