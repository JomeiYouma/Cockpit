import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { ContactPicker } from '@/components/contacts/ContactPicker';
import { OrganisationPicker } from '@/components/organisations/OrganisationPicker';
import { ProjetPicker } from '@/components/projets/ProjetPicker';
import { useCreateTache } from '@/hooks/useTaches';
import { STATUT_LABEL, STATUT_VALUES } from './TacheStatutBadge';
import { toast } from '@/lib/toast';
import type { StatutTache, Tache } from '@/types/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (tache: Tache) => void;
  defaultTitre?: string;
  /**
   * Pré-attache de contexte, transmis par le parent (ex: NoteForm) pour que
   * la tâche créée à la volée hérite des rattachements du formulaire d'où on
   * l'a ouverte. Évite que les tâches créées depuis le TachePicker d'une
   * note se retrouvent orphelines.
   */
  defaultContext?: {
    contactAssocie?: number;
    organisationAssociee?: number;
    projetAssocie?: number;
  };
}

export function QuickCreateTacheModal({
  open,
  onClose,
  onCreated,
  defaultTitre,
  defaultContext,
}: Props) {
  const [titre, setTitre] = useState(defaultTitre ?? '');
  const [statut, setStatut] = useState<StatutTache>('a_faire');
  const [echeance, setEcheance] = useState('');
  const [contact, setContact] = useState<number | undefined>(defaultContext?.contactAssocie);
  const [organisation, setOrganisation] = useState<number | undefined>(
    defaultContext?.organisationAssociee,
  );
  const [projet, setProjet] = useState<number | undefined>(defaultContext?.projetAssocie);

  const createMutation = useCreateTache();

  // Resync à chaque ouverture (defaults peuvent évoluer entre deux ouvertures
  // si l'utilisateur change le contexte du formulaire parent).
  useEffect(() => {
    if (open) {
      setTitre(defaultTitre ?? '');
      setStatut('a_faire');
      setEcheance('');
      setContact(defaultContext?.contactAssocie);
      setOrganisation(defaultContext?.organisationAssociee);
      setProjet(defaultContext?.projetAssocie);
    }
  }, [open, defaultTitre, defaultContext]);

  const handleClose = () => {
    onClose();
  };

  const submit = async () => {
    if (!titre.trim()) return;
    try {
      const result = await createMutation.mutateAsync({
        titreTache: titre.trim(),
        statutTache: statut,
        ...(echeance ? { dateEcheance: echeance } : {}),
        ...(contact ? { contactAssocie: contact } : {}),
        ...(organisation ? { organisationAssociee: organisation } : {}),
        ...(projet ? { projetAssocie: projet } : {}),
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
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Contact">
            <ContactPicker value={contact} onChange={setContact} noAutoFocus />
          </FormField>
          <FormField label="Organisation">
            <OrganisationPicker value={organisation} onChange={setOrganisation} noAutoFocus />
          </FormField>
          <FormField label="Projet">
            <ProjetPicker value={projet} onChange={setProjet} noAutoFocus />
          </FormField>
        </div>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche complète (description, checklist, priorité, sous-tâches…)
          plus tard.
        </p>
      </div>
    </Modal>
  );
}
