import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Clock, Power, PowerOff, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { FormField } from '@/components/ui/FormField';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { useUsersList, useUpdateUser } from '@/hooks/useUsers';
import { useMe } from '@/hooks/useAuth';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import type { RoleUser, User } from '@/types/api';

const ROLE_LABEL: Record<RoleUser, string> = {
  admin: 'Admin',
  membre: 'Membre',
  lecteur: 'Lecteur',
};

export function AdminUsersPage() {
  const { data: meData, isLoading: meLoading } = useMe();
  const usersQuery = useUsersList();
  const updateMutation = useUpdateUser();

  const [editing, setEditing] = useState<User | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);

  if (meLoading) return <FullScreenLoading />;
  if (meData?.user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const meId = meData.user.idUser;

  const handleSave = async (patch: { role?: RoleUser; nomComplet?: string }) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idUser, patch });
      toast.success('Utilisateur mis à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleToggleActif = async (user: User) => {
    const targetState = !user.actif;
    try {
      await updateMutation.mutateAsync({ id: user.idUser, patch: { actif: targetState } });
      toast.success(targetState ? 'Compte réactivé' : 'Compte désactivé');
      setDeactivateTarget(null);
    } catch (err) {
      toast.error('Impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<User>[] = [
    {
      key: 'user',
      header: 'Utilisateur',
      cell: (u) => (
        <div>
          <div className="font-medium text-ink-900">{u.nomComplet}</div>
          <div className="text-xs text-ink-500">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Rôle',
      cell: (u) => (
        <Badge tone={u.role === 'admin' ? 'brand' : u.role === 'membre' ? 'info' : 'neutral'}>
          {ROLE_LABEL[u.role]}
        </Badge>
      ),
    },
    {
      key: 'actif',
      header: 'État',
      cell: (u) =>
        u.actif ? (
          <Badge tone="success">Actif</Badge>
        ) : (
          <Badge tone="danger">Désactivé</Badge>
        ),
    },
    {
      key: 'derniere',
      header: 'Dernière connexion',
      cell: (u) => (
        <span className="text-ink-600 text-xs">
          {u.derniereConnexion ? formatDateTime(u.derniereConnexion) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: '140px',
      cell: (u) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>
            Éditer
          </Button>
          {u.idUser !== meId ? (
            u.actif ? (
              <button
                onClick={() => setDeactivateTarget(u)}
                className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600"
                title="Désactiver"
              >
                <PowerOff className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => handleToggleActif(u)}
                className="rounded p-1.5 text-ink-400 hover:bg-emerald-50 hover:text-emerald-600"
                title="Réactiver"
              >
                <Power className="h-4 w-4" />
              </button>
            )
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Utilisateurs</h1>
          <p className="text-sm text-ink-500">
            Gère les rôles et l'accès des membres de l'équipe. Les nouveaux utilisateurs sont
            créés automatiquement lors de leur première connexion Google.
          </p>
        </div>
      </div>

      <Card className="border-brand-200 bg-brand-50/50">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-600" />
          <div className="text-sm text-ink-700">
            <strong>Politique d'accès.</strong> Tout nouveau compte créé via Google est par
            défaut <Badge tone="neutral">lecteur</Badge> et <Badge tone="danger">inactif</Badge> —
            tu dois l'activer puis éventuellement le promouvoir en{' '}
            <Badge tone="info">membre</Badge>. Lecteur = consultation seule (read-only sur tous
            les modules). Tu ne peux pas te retirer admin ni te désactiver toi-même.
          </div>
        </div>
      </Card>

      {(() => {
        const pending = usersQuery.data?.users.filter((u) => !u.actif) ?? [];
        if (pending.length === 0) return null;
        return (
          <Card className="border-amber-200 bg-amber-50/60">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 text-amber-600" />
              <div className="flex-1 text-sm text-ink-800">
                <strong>
                  {pending.length} compte{pending.length > 1 ? 's' : ''} en attente d'activation
                </strong>
                <ul className="mt-1 space-y-0.5">
                  {pending.map((u) => (
                    <li key={u.idUser} className="text-xs text-ink-600">
                      • {u.nomComplet} ({u.email})
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-ink-500">
                  Clique sur l'icône <Power className="inline h-3 w-3" /> à côté d'un compte pour
                  l'activer.
                </p>
              </div>
            </div>
          </Card>
        );
      })()}

      <DataTable<User>
        columns={columns}
        rows={usersQuery.data?.users}
        loading={usersQuery.isLoading}
        rowKey={(u) => u.idUser}
        emptyState={<EmptyState title="Aucun utilisateur" />}
      />

      <EditUserModal
        user={editing}
        onClose={() => setEditing(null)}
        onSave={handleSave}
        loading={updateMutation.isPending}
        isSelf={editing?.idUser === meId}
      />

      <ConfirmDialog
        open={deactivateTarget !== null}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => deactivateTarget && handleToggleActif(deactivateTarget)}
        title={`Désactiver ${deactivateTarget?.nomComplet ?? 'cet utilisateur'} ?`}
        description="Le compte sera bloqué à la prochaine tentative de connexion."
        confirmLabel="Désactiver"
        tone="danger"
        loading={updateMutation.isPending}
      />
    </div>
  );
}

function EditUserModal({
  user,
  onClose,
  onSave,
  loading,
  isSelf,
}: {
  user: User | null;
  onClose: () => void;
  onSave: (patch: { role?: RoleUser; nomComplet?: string }) => void;
  loading: boolean;
  isSelf: boolean;
}) {
  const [role, setRole] = useState<RoleUser>(user?.role ?? 'membre');
  const [nomComplet, setNomComplet] = useState(user?.nomComplet ?? '');

  if (!user) return null;
  // Re-initialize on user change
  if (user && (role !== user.role || nomComplet !== user.nomComplet) && false) {
    // Placeholder; React re-renders this child fully when key changes
  }

  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      title={`Éditer ${user.nomComplet}`}
      size="sm"
      key={user.idUser}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button
            onClick={() => onSave({ role, nomComplet: nomComplet || undefined })}
            loading={loading}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Email" hint="Non modifiable (lié à Google)">
          <Input value={user.email} disabled />
        </FormField>
        <FormField label="Nom complet">
          <Input value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} />
        </FormField>
        <FormField
          label="Rôle"
          hint={isSelf ? "Tu ne peux pas te retirer le rôle admin à toi-même" : undefined}
        >
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value as RoleUser)}
            disabled={isSelf && user.role === 'admin'}
          >
            <option value="admin">Admin</option>
            <option value="membre">Membre</option>
            <option value="lecteur">Lecteur</option>
          </Select>
        </FormField>
      </div>
    </Modal>
  );
}
