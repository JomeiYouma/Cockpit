import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { useContactsList } from '@/hooks/useContacts';
import { useAttachContactToProjet } from '@/hooks/useProjetJunctions';
import { toast } from '@/lib/toast';
import type {
  NiveauInteret,
  RoleContactProjet,
  StatutLienContactProjet,
} from '@/types/api';

const ROLE_LABEL: Record<RoleContactProjet, string> = {
  client: 'Client',
  prospect: 'Prospect',
  prestataire: 'Prestataire',
  collaborateur: 'Collaborateur',
  equipier: 'Équipier',
  organisateur: 'Organisateur',
  participant: 'Participant',
  contact: 'Contact',
  autre: 'Autre',
};

const ROLE_VALUES: RoleContactProjet[] = [
  'client',
  'prospect',
  'prestataire',
  'collaborateur',
  'equipier',
  'organisateur',
  'participant',
  'contact',
  'autre',
];

const NIVEAU_INTERET_LABEL: Record<NiveauInteret, string> = {
  faible: 'Faible',
  moyen: 'Moyen',
  fort: 'Fort',
  partenaire: 'Partenaire',
};

const NIVEAU_INTERET_VALUES: NiveauInteret[] = ['faible', 'moyen', 'fort', 'partenaire'];

const STATUT_LIEN_LABEL: Record<StatutLienContactProjet, string> = {
  prospect: 'Prospect',
  actif: 'Actif',
  inactif: 'Inactif',
  archive: 'Archivé',
};

const STATUT_LIEN_VALUES: StatutLienContactProjet[] = [
  'prospect',
  'actif',
  'inactif',
  'archive',
];

interface Props {
  open: boolean;
  onClose: () => void;
  projetId: number;
}

export function AttachContactModal({ open, onClose, projetId }: Props) {
  const [search, setSearch] = useState('');
  const [contactId, setContactId] = useState<number | null>(null);
  const [contactLabel, setContactLabel] = useState('');
  const [role, setRole] = useState<RoleContactProjet | ''>('collaborateur');
  const [niveauInteret, setNiveauInteret] = useState<NiveauInteret | ''>('');
  const [statutLien, setStatutLien] = useState<StatutLienContactProjet | ''>('');
  const [notes, setNotes] = useState('');

  const contactsQuery = useContactsList({ q: search || undefined, pageSize: 8 });
  const attachMutation = useAttachContactToProjet(projetId);

  const reset = () => {
    setSearch('');
    setContactId(null);
    setContactLabel('');
    setRole('collaborateur');
    setNiveauInteret('');
    setStatutLien('');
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
        roleDansProjet: role || undefined,
        niveauInteret: niveauInteret || undefined,
        statutLien: statutLien || undefined,
        notes: notes || undefined,
      });
      toast.success('Contact rattaché au projet', contactLabel);
      handleClose();
    } catch (err) {
      toast.error('Rattachement impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Rattacher un contact"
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

        <FormField label="Rôle dans le projet">
          <Select value={role} onChange={(e) => setRole(e.target.value as RoleContactProjet | '')}>
            <option value="">— Non précisé —</option>
            {ROLE_VALUES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Niveau d'intérêt">
            <Select
              value={niveauInteret}
              onChange={(e) => setNiveauInteret(e.target.value as NiveauInteret | '')}
            >
              <option value="">— Non défini —</option>
              {NIVEAU_INTERET_VALUES.map((n) => (
                <option key={n} value={n}>
                  {NIVEAU_INTERET_LABEL[n]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Statut du lien">
            <Select
              value={statutLien}
              onChange={(e) =>
                setStatutLien(e.target.value as StatutLienContactProjet | '')
              }
            >
              <option value="">— Non défini —</option>
              {STATUT_LIEN_VALUES.map((s) => (
                <option key={s} value={s}>
                  {STATUT_LIEN_LABEL[s]}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Notes">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}

export { ROLE_LABEL };
