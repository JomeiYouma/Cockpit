import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Mail, FileText as FileIcon, Send, ArrowLeft, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { EmptyState } from '@/components/ui/EmptyState';
import { useTemplate, useTemplateRender, useTemplatesForSelect } from '@/hooks/useTemplates';
import { useContact } from '@/hooks/useContacts';
import { useContactsList } from '@/hooks/useContacts';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { gmailApi } from '@/api/gmail';
import { toast } from '@/lib/toast';

export function ComposeEmailPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const templateId = searchParams.get('template')
    ? Number(searchParams.get('template'))
    : null;
  const contactId = searchParams.get('contact')
    ? Number(searchParams.get('contact'))
    : null;

  const [projetId, setProjetId] = useState('');
  const [toOverride, setToOverride] = useState('');
  const [lienDossier, setLienDossier] = useState('');
  const [signature, setSignature] = useState('');
  const [contactSearch, setContactSearch] = useState('');

  // Manual edit of the rendered output
  const [editedObjet, setEditedObjet] = useState<string | null>(null);
  const [editedCorps, setEditedCorps] = useState<string | null>(null);

  const templatesQuery = useTemplatesForSelect();
  const templateQuery = useTemplate(templateId);
  const projetsQuery = useProjetsForSelect();
  const contactQuery = useContact(contactId ?? undefined);

  const contactsSearchQuery = useContactsList({
    q: contactSearch || undefined,
    pageSize: 8,
  });

  // Reset edits when template/contact/context changes
  useEffect(() => {
    setEditedObjet(null);
    setEditedCorps(null);
  }, [templateId, contactId, projetId, lienDossier, signature]);

  const renderInput = useMemo(
    () => ({
      contactId: contactId ?? undefined,
      projetId: projetId ? Number(projetId) : undefined,
      lienDossier: lienDossier || undefined,
      signature: signature || undefined,
    }),
    [contactId, projetId, lienDossier, signature],
  );

  const renderQuery = useTemplateRender(templateId, renderInput);

  const objet = editedObjet ?? renderQuery.data?.objetEmail ?? '';
  const corps = editedCorps ?? renderQuery.data?.corpsEmail ?? '';

  const sendMutation = useMutation({
    mutationFn: (mode: 'send' | 'draft') => {
      if (!templateId || !contactId) throw new Error('Template et contact requis');
      // If user manually edited, fall through to raw gmail send/draft (bypass template re-render server-side)
      if (editedObjet !== null || editedCorps !== null) {
        const fn = mode === 'send' ? gmailApi.send : gmailApi.draft;
        const to = toOverride || contactQuery.data?.contact.emailPrincipal;
        if (!to) throw new Error('Aucune adresse destinataire disponible');
        return fn({
          to,
          subject: objet,
          body: corps,
          bodyType: 'text',
          contactPrincipal: contactId,
          projetPrincipal: projetId ? Number(projetId) : undefined,
          templateEmailUtilise: templateId,
        });
      }
      const fn = mode === 'send' ? gmailApi.sendFromTemplate : gmailApi.draftFromTemplate;
      return fn(templateId, {
        contactId,
        projetId: projetId ? Number(projetId) : undefined,
        to: toOverride || undefined,
        lienDossier: lienDossier || undefined,
        signature: signature || undefined,
      });
    },
    onSuccess: (_data, mode) => {
      toast.success(
        mode === 'send' ? 'Email envoyé' : 'Brouillon créé',
        mode === 'send'
          ? 'Le message part depuis ton compte Gmail.'
          : 'Visible dans tes brouillons Gmail.',
      );
      navigate('/interactions');
    },
    onError: (err) => {
      toast.error('Échec', err instanceof Error ? err.message : 'Erreur inconnue');
    },
  });

  const canSend = templateId !== null && contactId !== null && objet && corps;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" /> Retour
      </button>

      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Composer un email</h1>
        <p className="text-sm text-ink-500">
          Sélectionne un template, un destinataire, le contexte projet. Le rendu se met à
          jour automatiquement. Tu peux ajuster l'objet ou le corps avant d'envoyer.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[420px,1fr]">
        {/* Paramètres */}
        <Card className="space-y-4">
          <FormField label="Template" required>
            <Select
              value={templateId?.toString() ?? ''}
              onChange={(e) => {
                const next = new URLSearchParams(searchParams);
                if (e.target.value) next.set('template', e.target.value);
                else next.delete('template');
                setSearchParams(next, { replace: true });
              }}
              disabled={templatesQuery.isLoading}
            >
              <option value="">— Choisir un template —</option>
              {templatesQuery.data?.items.map((t) => (
                <option key={t.idTemplate} value={t.idTemplate}>
                  {t.nomTemplate}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Contact destinataire"
            required
            hint={contactQuery.data ? contactQuery.data.contact.emailPrincipal ?? '—' : undefined}
          >
            {contactId && contactQuery.data ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm">
                <span className="text-ink-900">
                  {contactQuery.data.contact.nomComplet || '(sans nom)'}
                </span>
                <button
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('contact');
                    setSearchParams(next, { replace: true });
                  }}
                  className="text-xs text-brand-700 hover:underline"
                >
                  Changer
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input
                  placeholder="Rechercher par nom, email…"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                />
                {contactSearch && contactsSearchQuery.data ? (
                  <div className="max-h-48 overflow-y-auto rounded-md border border-ink-200 bg-surface">
                    {contactsSearchQuery.data.items.length === 0 ? (
                      <p className="p-3 text-xs text-ink-500">Aucun résultat.</p>
                    ) : (
                      contactsSearchQuery.data.items.map((c) => (
                        <button
                          key={c.idContact}
                          onClick={() => {
                            const next = new URLSearchParams(searchParams);
                            next.set('contact', c.idContact.toString());
                            setSearchParams(next, { replace: true });
                            setContactSearch('');
                          }}
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-ink-100"
                        >
                          <div className="font-medium text-ink-900">
                            {c.nomComplet || '(sans nom)'}
                          </div>
                          <div className="text-xs text-ink-500">
                            {c.emailPrincipal ?? 'Pas d\'email'}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </FormField>

          <FormField label="Projet (contexte)">
            <Select
              value={projetId}
              onChange={(e) => setProjetId(e.target.value)}
              disabled={projetsQuery.isLoading}
            >
              <option value="">— Hérité du template —</option>
              {projetsQuery.data?.items.map((p) => (
                <option key={p.idProjet} value={p.idProjet}>
                  {p.nomProjet}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Destinataire override (To)"
            hint="Laisser vide pour utiliser l'email principal du contact"
          >
            <Input
              type="email"
              value={toOverride}
              onChange={(e) => setToOverride(e.target.value)}
              placeholder={contactQuery.data?.contact.emailPrincipal ?? ''}
            />
          </FormField>

          <FormField
            label="Lien dossier (override {{lien_dossier}})"
            hint="Surcharge la valeur par défaut du template"
          >
            <Input
              type="url"
              value={lienDossier}
              onChange={(e) => setLienDossier(e.target.value)}
            />
          </FormField>

          <FormField label="Signature ({{signature}})">
            <Textarea
              rows={3}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Ta signature personnalisée"
            />
          </FormField>

          {templateQuery.data ? (
            <div className="rounded-md bg-surface-2 p-3 text-xs text-ink-600">
              <FileIcon className="mr-1 inline h-3.5 w-3.5" />
              <strong>{templateQuery.data.template.nomTemplate}</strong>
              <Badge tone="neutral" className="ml-2">
                {templateQuery.data.template.typeMessage.replaceAll('_', ' ')}
              </Badge>
            </div>
          ) : null}
        </Card>

        {/* Preview / Edition */}
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-900">Aperçu du mail</h3>
              {renderQuery.isFetching ? (
                <span className="text-xs text-ink-500">Rendu en cours…</span>
              ) : editedObjet !== null || editedCorps !== null ? (
                <Badge tone="warning">Édité manuellement</Badge>
              ) : null}
            </div>

            {!templateId || !contactId ? (
              <EmptyState
                icon={<Mail className="h-8 w-8" />}
                title="Sélectionne un template et un contact"
                description="L'aperçu apparaîtra ici une fois la sélection complète."
              />
            ) : renderQuery.isError ? (
              <p className="text-sm text-red-600">
                Impossible de rendre le template :{' '}
                {renderQuery.error instanceof Error ? renderQuery.error.message : 'erreur'}
              </p>
            ) : (
              <>
                <FormField label="Objet">
                  <Input
                    value={objet}
                    onChange={(e) => setEditedObjet(e.target.value)}
                  />
                </FormField>
                <FormField label="Corps" hint="Édite directement si besoin d'un ajustement final">
                  <Textarea
                    rows={16}
                    value={corps}
                    onChange={(e) => setEditedCorps(e.target.value)}
                    className="font-mono text-xs"
                  />
                </FormField>
                {(editedObjet !== null || editedCorps !== null) && (
                  <button
                    onClick={() => {
                      setEditedObjet(null);
                      setEditedCorps(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
                  >
                    <Edit2 className="h-3 w-3" />
                    Revenir au rendu du template
                  </button>
                )}
              </>
            )}
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => sendMutation.mutate('draft')}
              loading={sendMutation.isPending && sendMutation.variables === 'draft'}
              disabled={!canSend}
            >
              Créer un brouillon
            </Button>
            <Button
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => sendMutation.mutate('send')}
              loading={sendMutation.isPending && sendMutation.variables === 'send'}
              disabled={!canSend}
            >
              Envoyer maintenant
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
