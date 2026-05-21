import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useAttachOrganisationToProjet } from '@/hooks/useProjetJunctions';
import { toast } from '@/lib/toast';
import type { TypeRelationOrganisationProjet } from '@/api/projets';

const TYPE_LABEL: Record<TypeRelationOrganisationProjet, string> = {
  partenaire: 'Partenaire',
  financeur: 'Financeur',
  lieu_accueil: "Lieu d'accueil",
  client: 'Client',
  commanditaire: 'Commanditaire',
  partenaire_scientifique: 'Partenaire scientifique',
  diffuseur: 'Diffuseur',
  sponsor: 'Sponsor',
  presse: 'Presse',
  reseau: 'Réseau',
};

const TYPE_VALUES: TypeRelationOrganisationProjet[] = [
  'partenaire',
  'financeur',
  'lieu_accueil',
  'client',
  'commanditaire',
  'partenaire_scientifique',
  'diffuseur',
  'sponsor',
  'presse',
  'reseau',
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
  const [statutRelation, setStatutRelation] = useState('');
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
          <Select value={statutRelation} onChange={(e) => setStatutRelation(e.target.value)}>
            <option value="">— Non défini —</option>
            <option value="prospect">Prospect</option>
            <option value="contact_etabli">Contact établi</option>
            <option value="partenaire_actif">Partenaire actif</option>
            <option value="partenaire_inactif">Partenaire inactif</option>
            <option value="archive">Archivé</option>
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
