import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { ContactPicker } from '@/components/contacts/ContactPicker';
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
  const [contactId, setContactId] = useState<number | undefined>(undefined);
  const [role, setRole] = useState<RoleContactProjet | ''>('collaborateur');
  const [niveauInteret, setNiveauInteret] = useState<NiveauInteret | ''>('');
  const [statutLien, setStatutLien] = useState<StatutLienContactProjet | ''>('');
  const [notes, setNotes] = useState('');

  const attachMutation = useAttachContactToProjet(projetId);

  const reset = () => {
    setContactId(undefined);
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
      toast.success('Contact rattaché au projet');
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
          <ContactPicker value={contactId} onChange={setContactId} />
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
