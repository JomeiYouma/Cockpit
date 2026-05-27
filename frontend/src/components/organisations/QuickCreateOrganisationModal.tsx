import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useCreateOrganisation } from '@/hooks/useOrganisations';
import { TYPE_LABEL, TYPE_VALUES } from './OrganisationTypeBadge';
import { toast } from '@/lib/toast';
import { describeApiError } from '@/lib/describeApiError';
import type { Organisation, TypeOrganisation } from '@/types/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (organisation: Organisation) => void;
}

export function QuickCreateOrganisationModal({ open, onClose, onCreated }: Props) {
  const [nom, setNom] = useState('');
  const [type, setType] = useState<TypeOrganisation | ''>('');
  const [ville, setVille] = useState('');

  const createMutation = useCreateOrganisation();

  const reset = () => {
    setNom('');
    setType('');
    setVille('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (!nom.trim()) return;
    try {
      const result = await createMutation.mutateAsync({
        input: {
          nomOrganisation: nom.trim(),
          typeOrganisation: type || undefined,
          ville: ville.trim() || undefined,
        },
      });
      toast.success('Organisation créée', result.organisation.nomOrganisation);
      onCreated(result.organisation);
      handleClose();
    } catch (err) {
      toast.error('Création impossible', describeApiError(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nouvelle organisation"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={createMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={submit}
            disabled={!nom.trim()}
            loading={createMutation.isPending}
          >
            Créer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Nom" required>
          <Input
            autoFocus
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="Nom de l'organisation"
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Type">
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as TypeOrganisation | '')}
            >
              <option value="">— Non défini —</option>
              {TYPE_VALUES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t as TypeOrganisation]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Ville">
            <Input value={ville} onChange={(e) => setVille(e.target.value)} />
          </FormField>
        </div>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche complète (site web, territoire, notes…) plus tard.
        </p>
      </div>
    </Modal>
  );
}
