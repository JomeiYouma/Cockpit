import { Construction } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-semibold text-ink-900">{title}</h1>
      <p className="mb-6 text-sm text-ink-500">
        Cette page sera implémentée à la sous-phase M3 (réplication du pattern Contacts).
      </p>
      <EmptyState
        icon={<Construction className="h-10 w-10" />}
        title="Module à venir"
        description={
          description ??
          'Le backend correspondant est prêt et fonctionnel — il ne manque que le front.'
        }
      />
    </div>
  );
}
