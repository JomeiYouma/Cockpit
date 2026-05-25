import { useQuery } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { MailHtmlFrame } from './MailHtmlFrame';
import { gmailInboxApi } from '@/api/gmail';
import { formatDateTime } from '@/lib/format';

export interface MessageViewData {
  idMessage: number;
  fromName: string | null;
  fromEmail: string | null;
  dateMessage: string | null;
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  snippet: string | null;
  lu: boolean;
}

/**
 * Rendu d'un message email. Si le corps n'est pas inclus dans le résumé
 * (cas backend qui n'embarque que le snippet), on le fetch à la volée par
 * idMessage — d'où le useQuery enabled seulement quand bodyText/bodyHtml
 * sont absents.
 */
export function MessageView({ message }: { message: MessageViewData }) {
  const bodyQuery = useQuery({
    queryKey: ['gmail', 'message', message.idMessage],
    queryFn: () => gmailInboxApi.getMessage(message.idMessage),
    enabled: !message.bodyText && !message.bodyHtml,
  });

  const body = bodyQuery.data?.message ?? message;
  const bodyText = body.bodyText ?? message.bodyText;
  const bodyHtml = body.bodyHtml ?? message.bodyHtml;

  return (
    <li className="rounded-lg border border-ink-200 bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-3 py-2 text-xs text-ink-600">
        <div>
          <span className="font-medium text-ink-900">
            {message.fromName ?? message.fromEmail ?? '—'}
          </span>
          {message.fromName && message.fromEmail ? (
            <span className="ml-1 text-ink-500">&lt;{message.fromEmail}&gt;</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {message.hasAttachments ? <Paperclip className="h-3.5 w-3.5" /> : null}
          {message.dateMessage ? <span>{formatDateTime(message.dateMessage)}</span> : null}
          {!message.lu ? <Badge tone="brand">Non lu</Badge> : null}
        </div>
      </div>
      <div className={bodyHtml ? '' : 'p-3'}>
        {bodyQuery.isLoading && !bodyText && !bodyHtml ? (
          <div className="p-3 text-xs text-ink-400">Chargement…</div>
        ) : bodyHtml ? (
          <MailHtmlFrame html={bodyHtml} />
        ) : bodyText ? (
          <pre className="whitespace-pre-wrap font-sans text-sm text-ink-800">{bodyText}</pre>
        ) : (
          <p className="text-sm text-ink-500">{message.snippet ?? '(corps vide)'}</p>
        )}
      </div>
    </li>
  );
}
