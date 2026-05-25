import { Modal } from '@/components/ui/Modal';
import { InteractionForm } from '@/components/interactions/InteractionForm';
import type { EmailMessage, EmailThread } from '@/api/gmail';
import type { CreateInteractionInput } from '@/api/interactions';

interface InteractionFromMailModalProps {
  open: boolean;
  onClose: () => void;
  thread: EmailThread;
  messages: EmailMessage[];
  loading: boolean;
  onSubmit: (input: CreateInteractionInput) => void;
}

/**
 * Modal qui ouvre InteractionForm pré-rempli à partir du mail le plus
 * récent du thread. Le bouton « + Nouveau contact » du ContactPicker
 * propose en plus l'email/nom de l'expéditeur — utile quand le contact
 * n'existe pas encore en base.
 */
export function InteractionFromMailModal({
  open,
  onClose,
  thread,
  messages,
  loading,
  onSubmit,
}: InteractionFromMailModalProps) {
  const last = messages[messages.length - 1];
  const lastDate = last?.dateMessage ?? thread.dateDernier ?? new Date().toISOString();
  const isFromMe =
    !!last?.fromEmail &&
    !!thread.accountEmail &&
    last.fromEmail.toLowerCase() === thread.accountEmail.toLowerCase();
  const bodyText = last?.bodyText ?? last?.snippet ?? thread.snippet ?? '';

  // Si on est l'expéditeur (mail envoyé), l'« autre » est le premier
  // destinataire ; sinon, c'est l'expéditeur.
  const otherEmail = isFromMe ? last?.toEmails?.[0] : last?.fromEmail;
  const otherName = isFromMe ? null : last?.fromName;
  const [defaultPrenom, defaultNom] = splitName(otherName ?? null);

  const prefill = {
    dateInteraction: lastDate,
    typeInteraction: isFromMe ? ('mail_envoye' as const) : ('mail_recu' as const),
    canal: 'email' as const,
    contactPrincipal: thread.contactAssocie,
    titreInteraction: thread.subject ?? '(sans sujet)',
    resume: bodyText,
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Logguer une interaction depuis ce mail"
      size="lg"
    >
      <InteractionForm
        key={`${thread.idThread}-${open ? 'open' : 'closed'}`}
        initial={prefill}
        defaultContactEmail={otherEmail ?? undefined}
        defaultContactPrenom={defaultPrenom}
        defaultContactNom={defaultNom}
        loading={loading}
        submitLabel="Créer l'interaction"
        onCancel={onClose}
        onSubmit={(raw) => {
          onSubmit({
            ...(raw as CreateInteractionInput),
            origineEmail: 'gmail_manuel',
            ...(last?.externalId ? { emailMessageId: last.externalId } : {}),
          } as CreateInteractionInput);
        }}
      />
    </Modal>
  );
}

/** Découpe naïvement "Prénom Nom" — bon enough pour préremplir un modal. */
function splitName(full: string | null): [string | undefined, string | undefined] {
  if (!full) return [undefined, undefined];
  const cleaned = full.replace(/<[^>]+>/g, '').trim().replace(/^"|"$/g, '');
  if (!cleaned) return [undefined, undefined];
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return [parts[0], undefined];
  return [parts[0], parts.slice(1).join(' ')];
}
