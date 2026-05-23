import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useCreateContact } from '@/hooks/useContacts';
import { toast } from '@/lib/toast';
import type { CategorieContact, Contact } from '@/types/api';

const CATEGORIE_LABEL: Record<CategorieContact, string> = {
  pro: 'Pro',
  ami: 'Ami',
  famille: 'Famille',
  gaming: 'Gaming',
  autre: 'Autre',
};
const CATEGORIE_VALUES: CategorieContact[] = ['pro', 'ami', 'famille', 'gaming', 'autre'];

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (contact: Contact) => void;
  /** Pré-remplissages (typiquement depuis un mail : email du sender, nom extrait du from). */
  defaultPrenom?: string;
  defaultNom?: string;
  defaultEmail?: string;
}

export function QuickCreateContactModal({
  open,
  onClose,
  onCreated,
  defaultPrenom,
  defaultNom,
  defaultEmail,
}: Props) {
  const [prenom, setPrenom] = useState(defaultPrenom ?? '');
  const [nom, setNom] = useState(defaultNom ?? '');
  const [email, setEmail] = useState(defaultEmail ?? '');
  const [categorie, setCategorie] = useState<CategorieContact>('pro');

  // Resynchronise les valeurs par défaut à chaque ouverture (les props peuvent
  // changer entre deux ouvertures).
  useEffect(() => {
    if (open) {
      setPrenom(defaultPrenom ?? '');
      setNom(defaultNom ?? '');
      setEmail(defaultEmail ?? '');
      setCategorie('pro');
    }
  }, [open, defaultPrenom, defaultNom, defaultEmail]);

  const createMutation = useCreateContact();

  const canSubmit = prenom.trim() || nom.trim() || email.trim();

  const submit = async () => {
    if (!canSubmit) return;
    try {
      const result = await createMutation.mutateAsync({
        input: {
          prenom: prenom.trim() || undefined,
          nom: nom.trim() || undefined,
          emailPrincipal: email.trim() || undefined,
          categorie,
        },
      });
      toast.success('Contact créé', result.contact.nomComplet);
      onCreated(result.contact);
      onClose();
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau contact"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={createMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!canSubmit} loading={createMutation.isPending}>
            Créer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Prénom">
            <Input
              autoFocus
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              placeholder="Prénom"
            />
          </FormField>
          <FormField label="Nom">
            <Input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Nom"
            />
          </FormField>
        </div>
        <FormField label="Email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="exemple@domaine.com"
          />
        </FormField>
        <FormField label="Catégorie">
          <Select
            value={categorie}
            onChange={(e) => setCategorie(e.target.value as CategorieContact)}
          >
            {CATEGORIE_VALUES.map((c) => (
              <option key={c} value={c}>
                {CATEGORIE_LABEL[c]}
              </option>
            ))}
          </Select>
        </FormField>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche (téléphone, organisation, notes…) plus tard.
        </p>
      </div>
    </Modal>
  );
}
