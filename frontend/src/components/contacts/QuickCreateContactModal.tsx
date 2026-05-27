import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { OrganisationPicker } from '@/components/organisations/OrganisationPicker';
import { useCreateContact } from '@/hooks/useContacts';
import { toast } from '@/lib/toast';
import { describeApiError } from '@/lib/describeApiError';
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
  /**
   * Organisation à pré-attacher (transmise par le formulaire parent — ex:
   * InteractionForm). Pré-remplit le picker et lie automatiquement le
   * contact créé à cette organisation, sans clic supplémentaire.
   */
  defaultOrganisationId?: number;
}

export function QuickCreateContactModal({
  open,
  onClose,
  onCreated,
  defaultPrenom,
  defaultNom,
  defaultEmail,
  defaultOrganisationId,
}: Props) {
  const [prenom, setPrenom] = useState(defaultPrenom ?? '');
  const [nom, setNom] = useState(defaultNom ?? '');
  const [email, setEmail] = useState(defaultEmail ?? '');
  const [categorie, setCategorie] = useState<CategorieContact>('pro');
  const [organisationId, setOrganisationId] = useState<number | undefined>(
    defaultOrganisationId,
  );

  // Resynchronise les valeurs par défaut à chaque ouverture (les props peuvent
  // changer entre deux ouvertures).
  useEffect(() => {
    if (open) {
      setPrenom(defaultPrenom ?? '');
      setNom(defaultNom ?? '');
      setEmail(defaultEmail ?? '');
      setCategorie('pro');
      setOrganisationId(defaultOrganisationId);
    }
  }, [open, defaultPrenom, defaultNom, defaultEmail, defaultOrganisationId]);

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
          organisationPrincipale: organisationId,
        },
      });
      toast.success('Contact créé', result.contact.nomComplet);
      onCreated(result.contact);
      onClose();
    } catch (err) {
      toast.error('Création impossible', describeApiError(err));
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
        <div className="grid gap-3 sm:grid-cols-2">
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
          <FormField label="Organisation">
            <OrganisationPicker
              value={organisationId}
              onChange={setOrganisationId}
              noAutoFocus
            />
          </FormField>
        </div>
        <p className="text-xs text-ink-500">
          Tu pourras compléter la fiche (téléphone, fonction, notes…) plus tard.
        </p>
      </div>
    </Modal>
  );
}
