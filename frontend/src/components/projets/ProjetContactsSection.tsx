import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import {
  useDetachContactFromProjet,
  useProjetContacts,
} from '@/hooks/useProjetJunctions';
import { AttachContactModal, ROLE_LABEL } from './AttachContactModal';
import { toast } from '@/lib/toast';
import type { ContactProjetLink } from '@/api/projets';

interface Props {
  projetId: number;
}

export function ProjetContactsSection({ projetId }: Props) {
  const query = useProjetContacts(projetId);
  const [attachOpen, setAttachOpen] = useState(false);
  const [detachTarget, setDetachTarget] = useState<ContactProjetLink | null>(null);
  const detachMutation = useDetachContactFromProjet(projetId);

  const handleDetach = async () => {
    if (!detachTarget) return;
    try {
      await detachMutation.mutateAsync(detachTarget.idContactProjet);
      toast.success('Contact détaché du projet');
      setDetachTarget(null);
    } catch (err) {
      toast.error('Détachement impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-900">
          Contacts rattachés{' '}
          {!query.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAttachOpen(true)}>
          Rattacher un contact
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title="Aucun contact rattaché"
          description="Lie des contacts pour matérialiser leur rôle dans ce projet."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((link) => (
            <li
              key={link.idContactProjet}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/contacts/${link.contact.idContact}`}
                    className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {link.contact.nomComplet || '(sans nom)'}
                  </Link>
                  {link.roleDansProjet ? (
                    <Badge tone="brand">{ROLE_LABEL[link.roleDansProjet] ?? link.roleDansProjet}</Badge>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-ink-500">
                  {[link.contact.emailPrincipal, link.niveauInteret, link.statutLien]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <button
                onClick={() => setDetachTarget(link)}
                className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Détacher"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <AttachContactModal
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        projetId={projetId}
      />

      <ConfirmDialog
        open={detachTarget !== null}
        onClose={() => setDetachTarget(null)}
        onConfirm={handleDetach}
        title="Détacher ce contact du projet ?"
        description="Le contact reste dans la base, seul le lien est supprimé."
        confirmLabel="Détacher"
        tone="danger"
        loading={detachMutation.isPending}
      />
    </Card>
  );
}
