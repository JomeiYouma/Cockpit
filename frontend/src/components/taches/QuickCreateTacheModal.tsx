import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useCreateTache } from '@/hooks/useTaches';
import { STATUT_LABEL, STATUT_VALUES } from './TacheStatutBadge';
import { toast } from '@/lib/toast';
import type { StatutTache, Tache } from '@/types/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (tache: Tache) => void;
  defaultTitre?: string;
}

export function QuickCreateTacheModal({ open, onClose, onCreated, defaultTitre }: Props) {
  const [titre, setTitre] = useState(defaultTitre ?? '');
  const [statut, setStatut] = useState<StatutTache>('a_faire');
  const [echeance, setEcheance] = useState('');

  const createMutation = useCreateTache();

  const reset = () => {
    setTitre('');
    setStatut('a_faire');
    setEcheance('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (!titre.trim()) return;
    try {
      const result = await createMutation.mutateAsync({
        titreTache: titre.trim(),
        statutTache: statut,
        ...(echeance ? { dateEcheance: echeance } : {}),
      });
      toast.success('Tâche créée', result.tache.titreTache);
      onCreated(result.tache);
      handleClose();
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nouvelle tâche"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={createMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!titre.trim()} loading={createMutation.isPending}>
            Créer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Titre" required>
          <Input
            autoFocus
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            placeholder="Titre de la tâche"
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Statut">
            <Select value={statut} onChange={(e) => setStatut(e.target.value as StatutTache)}>
              {STATUT_VALUES.map((s) => (
                <option key={s} value={s}>
                  {STATUT_LABEL[s]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Échéance">
            <Input
              type="date"
              value={echeance}
              onChange={(e) => setEcheance(e.target.value)}
            />
          </FormField>
        </div>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche complète (description, checklist, rattachements,
          priorité…) plus tard.
        </p>
      </div>
    </Modal>
  );
}
