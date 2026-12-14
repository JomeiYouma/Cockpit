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
 * Modal that opens InteractionForm prefilled from the most recent e-mail of
 * the thread. The ContactPicker's "+ Nouveau contact" button also offers the
 * sender's e-mail/name, useful when the contact does not exist in the
 * database yet.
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

  // If the user is the sender (sent e-mail), the "other" party is the first
  // recipient; otherwise it is the sender.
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

/** Naive "First Last" split: good enough to prefill a modal. */
function splitName(full: string | null): [string | undefined, string | undefined] {
  if (!full) return [undefined, undefined];
  const cleaned = full.replace(/<[^>]+>/g, '').trim().replace(/^"|"$/g, '');
  if (!cleaned) return [undefined, undefined];
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return [parts[0], undefined];
  return [parts[0], parts.slice(1).join(' ')];
}
