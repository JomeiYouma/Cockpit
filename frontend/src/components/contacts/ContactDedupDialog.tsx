import { Link } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ContactStatutBadge } from './ContactStatutBadge';
import type { Contact } from '@/types/api';

interface Props {
  open: boolean;
  matches: Contact[];
  onClose: () => void;
  onForce: () => void;
  /** Ouvre l'écran de fusion field-par-field avec le contact existant choisi. */
  onMerge?: (existing: Contact) => void;
  loading?: boolean;
}

export function ContactDedupDialog({ open, matches, onClose, onForce, onMerge, loading }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Contact potentiellement déjà existant"
      description="Un ou plusieurs contacts semblent correspondre à ceux que tu veux créer. Tu peux utiliser l'existant, fusionner la nouvelle saisie dedans, ou créer un doublon."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button variant="danger" onClick={onForce} loading={loading}>
            Créer quand même
          </Button>
        </>
      }
    >
      <ul className="divide-y divide-ink-200">
        {matches.map((c) => (
          <li key={c.idContact} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  to={`/contacts/${c.idContact}`}
                  className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  onClick={onClose}
                >
                  {c.nomComplet || '(sans nom)'}
                </Link>
                <ContactStatutBadge statut={c.statutContact} />
              </div>
              <div className="mt-0.5 text-xs text-ink-500">
                {c.emailPrincipal ?? 'Pas d\'email'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onMerge ? (
                <Button size="sm" variant="secondary" onClick={() => onMerge(c)}>
                  Fusionner
                </Button>
              ) : null}
              <Link
                to={`/contacts/${c.idContact}`}
                onClick={onClose}
                className="text-xs text-brand-700 hover:underline"
              >
                Voir →
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
