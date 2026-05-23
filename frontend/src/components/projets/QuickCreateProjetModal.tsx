import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useCreateProjet } from '@/hooks/useProjets';
import { toast } from '@/lib/toast';
import type { PhaseProjet, Projet } from '@/types/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (projet: Projet) => void;
  /** Nom proposé par défaut (depuis la barre de recherche du picker, par ex.). */
  defaultNom?: string;
}

const PHASES: { value: PhaseProjet; label: string }[] = [
  { value: 'ideation', label: 'Idéation' },
  { value: 'cadrage', label: 'Cadrage' },
  { value: 'actif', label: 'Actif' },
  { value: 'pause', label: 'En pause' },
  { value: 'bilan', label: 'Bilan' },
  { value: 'archive', label: 'Archivé' },
];

// codeProjet doit matcher /^[a-z0-9-]+$/ côté backend.
function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function QuickCreateProjetModal({ open, onClose, onCreated, defaultNom }: Props) {
  const [nom, setNom] = useState(defaultNom ?? '');
  const [code, setCode] = useState(defaultNom ? slugify(defaultNom) : '');
  const [codeTouched, setCodeTouched] = useState(false);
  const [phase, setPhase] = useState<PhaseProjet | ''>('');
  const [dateDebut, setDateDebut] = useState('');

  const createMutation = useCreateProjet();

  const reset = () => {
    setNom('');
    setCode('');
    setCodeTouched(false);
    setPhase('');
    setDateDebut('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleNomChange = (next: string) => {
    setNom(next);
    if (!codeTouched) setCode(slugify(next));
  };

  const submit = async () => {
    if (!nom.trim() || !code.trim()) return;
    try {
      const result = await createMutation.mutateAsync({
        nomProjet: nom.trim(),
        codeProjet: code.trim(),
        ...(phase ? { phaseProjet: phase } : {}),
        ...(dateDebut ? { dateDebut } : {}),
      });
      toast.success('Projet créé', result.projet.nomProjet);
      onCreated(result.projet);
      handleClose();
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const codeInvalid = code !== '' && !/^[a-z0-9-]+$/.test(code);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nouveau projet"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={createMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={submit}
            disabled={!nom.trim() || !code.trim() || codeInvalid}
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
            onChange={(e) => handleNomChange(e.target.value)}
            placeholder="Nom du projet"
          />
        </FormField>
        <FormField
          label="Code"
          required
          hint="Identifiant kebab-case, généré depuis le nom. Modifiable."
          error={codeInvalid ? 'kebab-case minuscules (lettres, chiffres, tirets)' : undefined}
        >
          <Input
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setCodeTouched(true);
            }}
            invalid={codeInvalid}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Phase">
            <Select value={phase} onChange={(e) => setPhase(e.target.value as PhaseProjet | '')}>
              <option value="">— Non défini —</option>
              {PHASES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Date de début">
            <Input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </FormField>
        </div>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche complète (description, responsables, dates de fin…) plus tard.
        </p>
      </div>
    </Modal>
  );
}
