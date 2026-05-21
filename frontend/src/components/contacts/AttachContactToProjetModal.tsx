import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { useProjetsForSelect } from '@/hooks/useProjets';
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

interface Props {
  open: boolean;
  onClose: () => void;
  contactId: number;
}

/**
 * Rattache un contact à un projet (vue inverse de `AttachContactModal`).
 * Sélectionne le projet, on garde role/niveau/statut/notes optionnels.
 */
export function AttachContactToProjetModal({ open, onClose, contactId }: Props) {
  const [projetId, setProjetId] = useState('');
  const [role, setRole] = useState<RoleContactProjet | ''>('collaborateur');
  const [niveauInteret, setNiveauInteret] = useState<NiveauInteret | ''>('');
  const [statutLien, setStatutLien] = useState<StatutLienContactProjet | ''>('');
  const [notes, setNotes] = useState('');

  const projetsQuery = useProjetsForSelect();
  const attachMutation = useAttachContactToProjet(Number(projetId) || 0);

  const reset = () => {
    setProjetId('');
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
    if (!projetId) return;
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
      title="Rattacher à un projet"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={attachMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!projetId} loading={attachMutation.isPending}>
            Rattacher
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Projet" required>
          <Select
            value={projetId}
            onChange={(e) => setProjetId(e.target.value)}
            disabled={projetsQuery.isLoading}
          >
            <option value="">— Choisir —</option>
            {projetsQuery.data?.items.map((p) => (
              <option key={p.idProjet} value={p.idProjet}>
                {p.nomProjet}
              </option>
            ))}
          </Select>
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
              <option value="faible">Faible</option>
              <option value="moyen">Moyen</option>
              <option value="fort">Fort</option>
              <option value="partenaire">Partenaire</option>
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
              <option value="prospect">Prospect</option>
              <option value="actif">Actif</option>
              <option value="inactif">Inactif</option>
              <option value="archive">Archivé</option>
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
