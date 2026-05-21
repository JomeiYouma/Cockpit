import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { Badge } from '@/components/ui/Badge';
import { useContactProjets } from '@/hooks/useProjetJunctions';
import { ROLE_LABEL } from '@/components/projets/AttachContactModal';
import { AttachContactToProjetModal } from './AttachContactToProjetModal';
import type { RoleContactProjet } from '@/types/api';

export function ContactProjetsTab({ contactId }: { contactId: number }) {
  const query = useContactProjets(contactId);
  const [attachOpen, setAttachOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setAttachOpen(true)}
        >
          Rattacher à un projet
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : !query.data?.items.length ? (
        <EmptyState
          icon={<FolderKanban className="h-8 w-8" />}
          title="Aucun projet"
          description="Rattache ce contact à un projet pour matérialiser son rôle."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {query.data.items.map((link) => (
            <li
              key={link.idContactProjet}
              className="flex items-center justify-between gap-3 py-3"
            >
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
      )}

      <AttachContactToProjetModal
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        contactId={contactId}
      />
    </div>
  );
}
