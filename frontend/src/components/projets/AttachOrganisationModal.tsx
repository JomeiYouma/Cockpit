import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useAttachOrganisationToProjet } from '@/hooks/useProjetJunctions';
import { toast } from '@/lib/toast';
import type {
  StatutRelationOrganisationProjet,
  TypeRelationOrganisationProjet,
} from '@/types/api';

const TYPE_LABEL: Record<TypeRelationOrganisationProjet, string> = {
  client: 'Client',
  prestataire: 'Prestataire',
  partenaire: 'Partenaire',
  sponsor: 'Sponsor',
  contact: 'Contact',
  autre: 'Autre',
};

const TYPE_VALUES: TypeRelationOrganisationProjet[] = [
  'client',
  'prestataire',
  'partenaire',
  'sponsor',
  'contact',
  'autre',
];

const STATUT_LABEL: Record<StatutRelationOrganisationProjet, string> = {
  prospect: 'Prospect',
  contact_etabli: 'Contact établi',
  actif: 'Actif',
  inactif: 'Inactif',
  archive: 'Archivé',
};

const STATUT_VALUES: StatutRelationOrganisationProjet[] = [
  'prospect',
  'contact_etabli',
  'actif',
  'inactif',
  'archive',
];

interface Props {
  open: boolean;
  onClose: () => void;
  projetId: number;
}

export function AttachOrganisationModal({ open, onClose, projetId }: Props) {
  const [organisationId, setOrganisationId] = useState('');
  const [typeRelation, setTypeRelation] = useState<TypeRelationOrganisationProjet | ''>(
    'partenaire',
  );
  const [statutRelation, setStatutRelation] = useState<
    StatutRelationOrganisationProjet | ''
  >('');
  const [notes, setNotes] = useState('');

  const orgsQuery = useOrganisationsForSelect();
  const attachMutation = useAttachOrganisationToProjet(projetId);

  const reset = () => {
    setOrganisationId('');
    setTypeRelation('partenaire');
    setStatutRelation('');
    setNotes('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (!organisationId) return;
    try {
      await attachMutation.mutateAsync({
        organisation: Number(organisationId),
        typeRelation: typeRelation || undefined,
        statutRelation: statutRelation || undefined,
        notes: notes || undefined,
      });
      toast.success('Organisation rattachée');
      handleClose();
    } catch (err) {
      toast.error('Rattachement impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Rattacher une organisation"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={attachMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!organisationId} loading={attachMutation.isPending}>
            Rattacher
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Organisation" required>
          <Select
            value={organisationId}
            onChange={(e) => setOrganisationId(e.target.value)}
            disabled={orgsQuery.isLoading}
          >
            <option value="">— Choisir —</option>
            {orgsQuery.data?.items.map((o) => (
              <option key={o.idOrganisation} value={o.idOrganisation}>
                {o.nomOrganisation}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Type de relation">
          <Select
            value={typeRelation}
            onChange={(e) =>
              setTypeRelation(e.target.value as TypeRelationOrganisationProjet | '')
            }
          >
            <option value="">— Non précisé —</option>
            {TYPE_VALUES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Statut de la relation">
          <Select
            value={statutRelation}
            onChange={(e) =>
              setStatutRelation(e.target.value as StatutRelationOrganisationProjet | '')
            }
          >
            <option value="">— Non défini —</option>
            {STATUT_VALUES.map((s) => (
              <option key={s} value={s}>
                {STATUT_LABEL[s]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Notes">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}

export { TYPE_LABEL as ORGA_PROJET_TYPE_LABEL };
