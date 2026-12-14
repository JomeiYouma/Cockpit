import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FormField } from '@/components/ui/FormField';
import { emailAccountsApi } from '@/api/emailAccounts';
import type { EmailMessage, EmailThread } from '@/api/gmail';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';

interface ReplyModalProps {
  open: boolean;
  onClose: () => void;
  thread: EmailThread;
  messages: EmailMessage[];
}

/**
 * Quick reply modal for a thread. Prefills the recipient and subject
 * (with an Re: prefix). Sending goes through the thread's account (Gmail API
 * or SMTP depending on the provider).
 */
export function ReplyModal({ open, onClose, thread, messages }: ReplyModalProps) {
  const last = messages[messages.length - 1];
  const defaultTo = last?.fromEmail ?? '';
  const baseSubject = thread.subject ?? '';
  const defaultSubject = /^re\s*:/i.test(baseSubject) ? baseSubject : `Re: ${baseSubject}`;

  const [to, setTo] = useState(defaultTo);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState('');

  // Resync the default values each time the modal opens: defaultTo /
  // defaultSubject change when the current thread changes, but they are only
  // resynced on opening.
  useEffect(() => {
    if (open) {
      setTo(defaultTo);
      setSubject(defaultSubject);
      setBody('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const sendMutation = useMutation({
    mutationFn: () =>
      emailAccountsApi.send(thread.idAccount, {
        to: to.trim(),
        subject: subject.trim(),
        body,
        bodyType: 'text',
      }),
    onSuccess: () => {
      toast.success('Message envoyé');
      onClose();
    },
    onError: (err) => {
      toast.error('Envoi impossible', err instanceof ApiError ? err.message : 'Erreur');
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Répondre"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sendMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={() => sendMutation.mutate()}
            disabled={!to.trim() || !subject.trim() || !body.trim()}
            loading={sendMutation.isPending}
          >
            Envoyer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Destinataire" required>
          <Input type="email" value={to} onChange={(e) => setTo(e.target.value)} />
        </FormField>
        <FormField label="Objet" required>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </FormField>
        <FormField label="Message" required>
          <Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
        </FormField>
        <p className="text-xs text-ink-400">Envoyé depuis le compte de ce thread.</p>
      </div>
    </Modal>
  );
}
