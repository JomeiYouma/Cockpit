import { Link } from 'react-router-dom';
import { FolderKanban } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { Badge } from '@/components/ui/Badge';
import { useContactProjets } from '@/hooks/useProjetJunctions';
import { ROLE_LABEL } from '@/components/projets/AttachContactModal';
import type { RoleContactProjet } from '@/api/projets';

export function ContactProjetsTab({ contactId }: { contactId: number }) {
  const query = useContactProjets(contactId);

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (!query.data?.items.length) {
    return (
      <EmptyState
        icon={<FolderKanban className="h-8 w-8" />}
        title="Aucun projet"
        description="Lie ce contact à un projet depuis la fiche projet (section Contacts rattachés)."
      />
    );
  }

  return (
    <ul className="divide-y divide-ink-200">
      {query.data.items.map((link) => (
        <li key={link.idContactProjet} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <Link
              to={`/projets/${link.projet.idProjet}`}
              className="text-sm font-medium text-ink-900 hover:text-brand-700"
            >
              {link.projet.nomProjet}
            </Link>
            <div className="mt-0.5 text-xs text-ink-500">{link.projet.codeProjet}</div>
          </div>
          {link.roleDansProjet ? (
            <Badge tone="brand">
              {ROLE_LABEL[link.roleDansProjet as RoleContactProjet] ?? link.roleDansProjet}
            </Badge>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
