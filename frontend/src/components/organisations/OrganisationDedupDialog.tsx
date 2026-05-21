import { Link } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { OrganisationTypeBadge } from './OrganisationTypeBadge';
import type { Organisation } from '@/types/api';

interface Props {
  open: boolean;
  matches: Organisation[];
  onClose: () => void;
  onForce: () => void;
  loading?: boolean;
}

export function OrganisationDedupDialog({
  open,
  matches,
  onClose,
  onForce,
  loading,
}: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Organisation potentiellement déjà existante"
      description="Un ou plusieurs noms ou sites web correspondent à ceux que tu veux créer."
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
        {matches.map((o) => (
          <li
            key={o.idOrganisation}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  to={`/organisations/${o.idOrganisation}`}
                  className="truncate text-sm font-medium text-ink-900 hover:text-brand-700"
                  onClick={onClose}
                >
                  {o.nomOrganisation}
                </Link>
                <OrganisationTypeBadge type={o.typeOrganisation} />
              </div>
              <div className="mt-0.5 text-xs text-ink-500">
                {[o.siteWeb, o.ville].filter(Boolean).join(' · ') || '—'}
              </div>
            </div>
            <Link
              to={`/organisations/${o.idOrganisation}`}
              onClick={onClose}
              className="text-xs text-brand-700 hover:underline"
            >
              Voir la fiche →
            </Link>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
