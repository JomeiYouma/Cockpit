import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Mail, Phone, Power, PowerOff } from 'lucide-react';
import { Tabs } from '@/components/ui/Tabs';
import { ContactInteractionsTab } from '@/components/contacts/ContactInteractionsTab';
import { ContactActionsTab } from '@/components/contacts/ContactActionsTab';
import { ContactProjetsTab } from '@/components/contacts/ContactProjetsTab';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FullScreenLoading, Skeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ContactForm } from '@/components/contacts/ContactForm';
import { ContactStatutBadge } from '@/components/contacts/ContactStatutBadge';
import { CustomFieldsDisplay } from '@/components/schema/CustomFieldsSection';
import {
  useContact,
  useDeactivateContact,
  useUpdateContact,
} from '@/hooks/useContacts';
import { useOrganisation } from '@/hooks/useOrganisations';
import { useUsersList } from '@/hooks/useUsers';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { formatDate, formatDateTime } from '@/lib/format';

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-ink-500">
        {label}
      </div>
      <div className="mt-0.5 text-sm text-ink-900">
        {value ?? <span className="text-ink-400">—</span>}
      </div>
    </div>
  );
}

export function ContactDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'interactions' | 'actions' | 'projets'>(
    'interactions',
  );

  const query = useContact(id);
  const contact = query.data?.contact;
  const orgQuery = useOrganisation(contact?.organisationPrincipale ?? null);
  const usersQuery = useUsersList();
  const updateMutation = useUpdateContact();
  const deactivateMutation = useDeactivateContact();

  if (query.isLoading) return <FullScreenLoading />;
  if (query.isError || !contact) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="Contact introuvable"
          description={
            query.error instanceof ApiError
              ? query.error.message
              : 'Cette fiche n\'existe plus ou tu n\'y as pas accès.'
          }
          action={
            <Button variant="secondary" onClick={() => navigate('/contacts')}>
              Retour à la liste
            </Button>
          }
        />
      </div>
    );
  }

  const proprietaire = contact.proprietaireInterne
    ? usersQuery.data?.users.find((u) => u.idUser === contact.proprietaireInterne)
    : null;

  const handleUpdate = async (input: Record<string, unknown>) => {
    try {
      await updateMutation.mutateAsync({ id: contact.idContact, patch: input });
      toast.success('Contact mis à jour');
      setEditOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      toast.error('Mise à jour impossible', message);
    }
  };

  const handleDeactivate = async () => {
    try {
      await deactivateMutation.mutateAsync(contact.idContact);
      toast.success('Contact désactivé');
      setConfirmOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      toast.error('Désactivation impossible', message);
    }
  };

  const handleReactivate = async () => {
    try {
      await updateMutation.mutateAsync({
        id: contact.idContact,
        patch: { actif: true },
      });
      toast.success('Contact réactivé');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      toast.error('Réactivation impossible', message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          to="/contacts"
          className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux contacts
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-ink-900">
              {contact.nomComplet || '(sans nom)'}
            </h1>
            <ContactStatutBadge statut={contact.statutContact} />
            {!contact.actif ? <Badge tone="danger">Désactivé</Badge> : null}
          </div>
          {contact.fonction ? (
            <p className="mt-1 text-sm text-ink-500">{contact.fonction}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<Edit3 className="h-4 w-4" />}
            onClick={() => setEditOpen(true)}
          >
            Éditer
          </Button>
          {contact.actif ? (
            <Button
              variant="danger"
              leftIcon={<PowerOff className="h-4 w-4" />}
              onClick={() => setConfirmOpen(true)}
            >
              Désactiver
            </Button>
          ) : (
            <Button
              variant="primary"
              leftIcon={<Power className="h-4 w-4" />}
              onClick={handleReactivate}
              loading={updateMutation.isPending}
            >
              Réactiver
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 lg:col-span-2">
          <h3 className="text-sm font-semibold text-ink-900">Coordonnées</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Email principal"
              value={
                contact.emailPrincipal ? (
                  <a
                    href={`mailto:${contact.emailPrincipal}`}
                    className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {contact.emailPrincipal}
                  </a>
                ) : null
              }
            />
            <Field
              label="Email secondaire"
              value={contact.emailSecondaire}
            />
            <Field
              label="Téléphone"
              value={
                contact.telephone ? (
                  <a
                    href={`tel:${contact.telephone}`}
                    className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {contact.telephone}
                  </a>
                ) : null
              }
            />
            <Field
              label="Organisation"
              value={
                contact.organisationPrincipale ? (
                  orgQuery.isLoading ? (
                    <Skeleton className="h-4 w-32" />
                  ) : orgQuery.data?.organisation ? (
                    <Link
                      to={`/organisations/${orgQuery.data.organisation.idOrganisation}`}
                      className="text-brand-700 hover:underline"
                    >
                      {orgQuery.data.organisation.nomOrganisation}
                    </Link>
                  ) : (
                    `#${contact.organisationPrincipale}`
                  )
                ) : null
              }
            />
          </div>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">Suivi</h3>
          <div className="space-y-3">
            <Field
              label="Niveau de relation"
              value={contact.niveauRelation}
            />
            <Field
              label="Propriétaire interne"
              value={proprietaire?.nomComplet}
            />
            <Field
              label="Source initiale"
              value={contact.sourceInitiale}
            />
            <Field
              label="Dernier contact"
              value={formatDate(contact.dernierContactDate)}
            />
            <Field
              label="Prochaine action"
              value={formatDate(contact.prochaineActionDate)}
            />
          </div>
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="text-sm font-semibold text-ink-900">Newsletter</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            label="Consentement"
            value={
              <Badge tone={contact.consentementMailing ? 'success' : 'neutral'}>
                {contact.consentementMailing ? 'Oui' : 'Non'}
              </Badge>
            }
          />
          <Field
            label="Date du consentement"
            value={formatDateTime(contact.dateConsentement)}
          />
          <Field
            label="Origine"
            value={contact.origineConsentement}
          />
        </div>
      </Card>

      {contact.notesGenerales ? (
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">Notes</h3>
          <p className="whitespace-pre-wrap text-sm text-ink-700">{contact.notesGenerales}</p>
        </Card>
      ) : null}

      <CustomFieldsCard data={contact.customData} />

      <Card className="space-y-3">
        <Tabs
          tabs={[
            { key: 'interactions', label: 'Interactions' },
            { key: 'actions', label: 'Actions' },
            { key: 'projets', label: 'Projets rattachés' },
          ]}
          active={activeTab}
          onChange={setActiveTab}
        />
        {activeTab === 'interactions' ? (
          <ContactInteractionsTab contactId={contact.idContact} />
        ) : activeTab === 'actions' ? (
          <ContactActionsTab contactId={contact.idContact} />
        ) : (
          <ContactProjetsTab contactId={contact.idContact} />
        )}
      </Card>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Éditer ${contact.nomComplet || 'le contact'}`}
        size="lg"
      >
        <ContactForm
          initial={contact}
          loading={updateMutation.isPending}
          onCancel={() => setEditOpen(false)}
          onSubmit={handleUpdate}
          submitLabel="Enregistrer les modifications"
        />
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDeactivate}
        title="Désactiver ce contact ?"
        description={
          contact.nomComplet
            ? `${contact.nomComplet} sera marqué comme inactif et n'apparaîtra plus dans la liste par défaut. L'historique est conservé.`
            : 'Ce contact sera marqué comme inactif. L\'historique est conservé.'
        }
        confirmLabel="Désactiver"
        tone="danger"
        loading={deactivateMutation.isPending}
      />

      <div className="text-xs text-ink-400">
        Créé le {formatDateTime(contact.dateCreation)} · Modifié le{' '}
        {formatDateTime(contact.dateMaj)}
      </div>
    </div>
  );
}

function CustomFieldsCard({ data }: { data: Record<string, unknown> | null | undefined }) {
  if (!data || Object.values(data).every((v) => v === null || v === undefined || v === '')) {
    return null;
  }
  return (
    <Card className="space-y-3">
      <CustomFieldsDisplay entity="contacts" data={data} />
    </Card>
  );
}
