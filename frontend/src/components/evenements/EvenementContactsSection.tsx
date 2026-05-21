import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ContactCategorieBadge } from '@/components/contacts/ContactStatutBadge';
import { useContactsList } from '@/hooks/useContacts';
import { evenementsApi, type EvenementContactLink } from '@/api/evenements';
import { toast } from '@/lib/toast';

interface Props {
  evenementId: number;
}

export function EvenementContactsSection({ evenementId }: Props) {
  const qc = useQueryClient();
  const queryKey = ['evenement', evenementId, 'contacts'];

  const query = useQuery({
    queryKey,
    queryFn: () => evenementsApi.listContacts(evenementId),
  });

  const detachMutation = useMutation({
    mutationFn: (linkId: number) => evenementsApi.detachContact(evenementId, linkId),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });

  const [attachOpen, setAttachOpen] = useState(false);
  const [detachTarget, setDetachTarget] = useState<EvenementContactLink | null>(null);

  const handleDetach = async () => {
    if (!detachTarget) return;
    try {
      await detachMutation.mutateAsync(detachTarget.idEvenementContact);
      toast.success('Contact retiré de l\'événement');
      setDetachTarget(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const items = query.data?.items ?? [];

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-900">
          Contacts présents{' '}
          {!query.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setAttachOpen(true)}
        >
          Ajouter un contact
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
          description="Enregistre les gens que tu as rencontrés ou avec qui tu as échangé."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((link) => (
            <li
              key={link.idEvenementContact}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/contacts/${link.contact.idContact}`}
                    className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  >
                    {link.contact.nomComplet || '(sans nom)'}
                  </Link>
                  <ContactCategorieBadge categorie={link.contact.categorie} />
                  {link.contact.sousCategorie ? (
                    <Badge tone="neutral">{link.contact.sousCategorie}</Badge>
                  ) : null}
                  {link.role ? <Badge tone="brand">{link.role}</Badge> : null}
                </div>
                <div className="mt-0.5 text-xs text-ink-500">
                  {[link.contact.emailPrincipal, link.contact.fonction]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </div>
                {link.notes ? (
                  <p className="mt-1 text-xs text-ink-600">{link.notes}</p>
                ) : null}
              </div>
              <button
                onClick={() => setDetachTarget(link)}
                className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Retirer"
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
        evenementId={evenementId}
        onAttached={() => qc.invalidateQueries({ queryKey })}
      />

      <ConfirmDialog
        open={detachTarget !== null}
        onClose={() => setDetachTarget(null)}
        onConfirm={handleDetach}
        title="Retirer ce contact de l'événement ?"
        description="Le contact reste dans la base, seul le lien à l'événement est supprimé."
        confirmLabel="Retirer"
        tone="danger"
        loading={detachMutation.isPending}
      />
    </Card>
  );
}

interface AttachProps {
  open: boolean;
  onClose: () => void;
  evenementId: number;
  onAttached: () => void;
}

function AttachContactModal({ open, onClose, evenementId, onAttached }: AttachProps) {
  const [search, setSearch] = useState('');
  const [contactId, setContactId] = useState<number | null>(null);
  const [contactLabel, setContactLabel] = useState('');
  const [role, setRole] = useState('');
  const [notes, setNotes] = useState('');

  const contactsQuery = useContactsList({ q: search || undefined, pageSize: 8 });

  const attachMutation = useMutation({
    mutationFn: (input: { contact: number; role?: string; notes?: string }) =>
      evenementsApi.attachContact(evenementId, input),
  });

  const reset = () => {
    setSearch('');
    setContactId(null);
    setContactLabel('');
    setRole('');
    setNotes('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (!contactId) return;
    try {
      await attachMutation.mutateAsync({
        contact: contactId,
        role: role || undefined,
        notes: notes || undefined,
      });
      toast.success('Contact ajouté', contactLabel);
      onAttached();
      handleClose();
    } catch (err) {
      toast.error('Rattachement impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Ajouter un contact présent"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={attachMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!contactId} loading={attachMutation.isPending}>
            Rattacher
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Contact" required>
          {contactId ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm">
              <span className="text-ink-900">{contactLabel}</span>
              <button
                onClick={() => {
                  setContactId(null);
                  setContactLabel('');
                }}
                className="text-xs text-brand-700 hover:underline"
              >
                Changer
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Input
                placeholder="Rechercher un contact…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && contactsQuery.data ? (
                <div className="max-h-48 overflow-y-auto rounded-md border border-ink-200 bg-surface">
                  {contactsQuery.data.items.length === 0 ? (
                    <p className="p-3 text-xs text-ink-500">Aucun résultat</p>
                  ) : (
                    contactsQuery.data.items.map((c) => (
                      <button
                        key={c.idContact}
                        onClick={() => {
                          setContactId(c.idContact);
                          setContactLabel(
                            c.nomComplet
                              ? `${c.nomComplet}${c.emailPrincipal ? ` (${c.emailPrincipal})` : ''}`
                              : c.emailPrincipal ?? `#${c.idContact}`,
                          );
                          setSearch('');
                        }}
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-ink-100"
                      >
                        <div className="font-medium text-ink-900">
                          {c.nomComplet || '(sans nom)'}
                        </div>
                        <div className="text-xs text-ink-500">{c.emailPrincipal ?? '—'}</div>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          )}
        </FormField>

        <FormField label="Rôle / contexte" hint="Optionnel — ex: intervenant, public, co-organisateur">
          <Input value={role} onChange={(e) => setRole(e.target.value)} />
        </FormField>

        <FormField label="Notes" hint="Optionnel — ce dont vous avez parlé, à retenir…">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}
