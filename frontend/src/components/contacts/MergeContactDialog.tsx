import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useUpdateContact } from '@/hooks/useContacts';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useUsersList } from '@/hooks/useUsers';
import { toast } from '@/lib/toast';
import type { Contact } from '@/types/api';

interface MergeField {
  key: keyof Contact;
  label: string;
  format?: (v: unknown) => string;
}

const FIELDS: MergeField[] = [
  { key: 'prenom', label: 'Prénom' },
  { key: 'nom', label: 'Nom' },
  { key: 'emailPrincipal', label: 'Email principal' },
  { key: 'emailSecondaire', label: 'Email secondaire' },
  { key: 'telephone', label: 'Téléphone' },
  { key: 'fonction', label: 'Fonction' },
  { key: 'organisationPrincipale', label: 'Organisation' },
  { key: 'statutContact', label: 'Statut' },
  { key: 'niveauRelation', label: 'Niveau relation' },
  { key: 'proprietaireInterne', label: 'Propriétaire' },
  { key: 'sourceInitiale', label: 'Source' },
  { key: 'consentementMailing', label: 'Consentement mailing' },
  { key: 'notesGenerales', label: 'Notes' },
  { key: 'dernierContactDate', label: 'Dernier contact' },
  { key: 'prochaineActionDate', label: 'Prochaine action' },
];

interface Props {
  open: boolean;
  existing: Contact | null;
  incoming: Record<string, unknown> | null;
  onClose: () => void;
  onMerged: (mergedId: number) => void;
}

type Choice = 'existing' | 'incoming';

/**
 * Fusion field-par-field d'un contact existant avec une saisie en doublon.
 * L'utilisateur choisit pour chaque champ : garder l'existant ou prendre le nouveau.
 * Par défaut on garde l'existant sauf si vide → on prend le nouveau.
 *
 * Le merge est appliqué via PATCH sur le contact existant. Le « nouveau »
 * contact n'est jamais créé en base.
 */
export function MergeContactDialog({ open, existing, incoming, onClose, onMerged }: Props) {
  const orgsQuery = useOrganisationsForSelect();
  const usersQuery = useUsersList();
  const updateMutation = useUpdateContact();
  const [choices, setChoices] = useState<Record<string, Choice>>({});

  // Initialise les choix par défaut quand le dialog s'ouvre
  useEffect(() => {
    if (!open || !existing || !incoming) return;
    const init: Record<string, Choice> = {};
    for (const f of FIELDS) {
      const e = existing[f.key];
      const i = (incoming as Record<string, unknown>)[f.key as string];
      // Si nouveau a une valeur ET ancien est vide → prendre le nouveau par défaut
      if (isEmpty(e) && !isEmpty(i)) init[f.key as string] = 'incoming';
      else init[f.key as string] = 'existing';
    }
    setChoices(init);
  }, [open, existing, incoming]);

  const orgLookup = useMemo(() => {
    const m = new Map<number, string>();
    for (const o of orgsQuery.data?.items ?? []) m.set(o.idOrganisation, o.nomOrganisation);
    return m;
  }, [orgsQuery.data]);

  const userLookup = useMemo(() => {
    const m = new Map<number, string>();
    for (const u of usersQuery.data?.users ?? []) m.set(u.idUser, u.nomComplet);
    return m;
  }, [usersQuery.data]);

  if (!open || !existing || !incoming) return null;

  const formatValue = (key: string, v: unknown): string => {
    if (isEmpty(v)) return '—';
    if (key === 'organisationPrincipale' && typeof v === 'number') {
      return orgLookup.get(v) ?? `#${v}`;
    }
    if (key === 'proprietaireInterne' && typeof v === 'number') {
      return userLookup.get(v) ?? `#${v}`;
    }
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    return String(v);
  };

  const handleSubmit = async () => {
    // Construit le patch avec les valeurs choisies, en ne gardant que les
    // champs où on a sélectionné « incoming » (donc qui diffèrent ou complètent).
    const patch: Record<string, unknown> = {};
    for (const f of FIELDS) {
      const k = f.key as string;
      if (choices[k] === 'incoming') {
        const value = (incoming as Record<string, unknown>)[k];
        patch[k] = value ?? null;
      }
    }
    if (Object.keys(patch).length === 0) {
      toast.info("Rien à fusionner — tu as gardé tous les champs de l'existant");
      onClose();
      return;
    }
    try {
      await updateMutation.mutateAsync({ id: existing.idContact, patch });
      toast.success('Contact fusionné', `${existing.nomComplet} mis à jour`);
      onMerged(existing.idContact);
    } catch (err) {
      toast.error('Fusion impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const incomingMap = incoming as Record<string, unknown>;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Fusionner avec ${existing.nomComplet || '(sans nom)'}`}
      description="Pour chaque champ, choisis la version à conserver. L'existant est mis à jour ; aucune nouvelle ligne n'est créée."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={updateMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={handleSubmit} loading={updateMutation.isPending}>
            Fusionner
          </Button>
        </>
      }
    >
      <div className="space-y-1">
        <div className="grid grid-cols-[1fr_1fr_1fr] gap-3 border-b border-ink-200 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
          <div>Champ</div>
          <div className="flex items-center gap-2">
            Existant <Badge tone="info">#{existing.idContact}</Badge>
          </div>
          <div>Nouveau (CSV/formulaire)</div>
        </div>
        {FIELDS.map((f) => {
          const k = f.key as string;
          const existVal = existing[f.key];
          const incVal = incomingMap[k];
          const sameValue = !isEmpty(existVal) && !isEmpty(incVal) && existVal === incVal;
          if (isEmpty(existVal) && isEmpty(incVal)) return null;
          return (
            <div
              key={k}
              className="grid grid-cols-[1fr_1fr_1fr] gap-3 border-b border-ink-100 py-2 text-sm"
            >
              <div className="text-ink-700">{f.label}</div>
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name={`merge-${k}`}
                  className="mt-0.5"
                  checked={choices[k] === 'existing'}
                  onChange={() => setChoices({ ...choices, [k]: 'existing' })}
                  disabled={sameValue}
                />
                <span className="text-ink-900">{formatValue(k, existVal)}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name={`merge-${k}`}
                  className="mt-0.5"
                  checked={choices[k] === 'incoming'}
                  onChange={() => setChoices({ ...choices, [k]: 'incoming' })}
                  disabled={sameValue}
                />
                <span className="text-ink-900">{formatValue(k, incVal)}</span>
              </label>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '';
}
