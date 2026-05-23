import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, MessageCircle, Paperclip, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { whatsappApi, type WhatsappMessage } from '@/api/whatsapp';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { MessagesPanelLayout } from './MessagesPanelLayout';

export function WhatsappPanel() {
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['whatsapp', 'status'],
    queryFn: () => whatsappApi.status(),
    refetchInterval: (query) => (query.state.data?.connected ? 60_000 : 5_000),
  });
  const status = statusQuery.data;

  const messagesQuery = useQuery({
    queryKey: ['whatsapp', 'messages'],
    queryFn: () => whatsappApi.messages(),
    enabled: !!status?.connected,
    refetchInterval: 60_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => whatsappApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['whatsapp', 'messages'] }),
  });
  const markAllMutation = useMutation({
    mutationFn: () => whatsappApi.markAllRead(),
    onSuccess: () => {
      toast.success('Tout marqué comme lu');
      qc.invalidateQueries({ queryKey: ['whatsapp', 'messages'] });
    },
  });

  return (
    <MessagesPanelLayout<WhatsappMessage>
      unread={messagesQuery.data?.unread ?? 0}
      showList={!!status?.connected}
      itemsLoading={messagesQuery.isLoading}
      items={messagesQuery.data?.items ?? []}
      getKey={(m) => m.idWhatsappMessage}
      isUnread={(m) => !m.lu}
      onMarkRead={(m) => markReadMutation.mutate(m.idWhatsappMessage)}
      onMarkAllRead={() => markAllMutation.mutate()}
      markAllPending={markAllMutation.isPending}
      emptyIcon={<MessageCircle className="h-8 w-8" />}
      emptyTitle="Aucun message"
      emptyDescription="Les messages reçus apparaîtront ici."
      renderRow={(m) => (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span className="font-medium text-ink-900">
              {m.auteurNom ?? m.auteurNumero ?? 'Inconnu'}
            </span>
            {m.estGroupe ? (
              <span className="inline-flex items-center gap-0.5">
                <Users className="h-3 w-3" />
                {m.chatNom ?? 'Groupe'}
              </span>
            ) : null}
            {m.hasMedia ? <Paperclip className="h-3 w-3" /> : null}
            {m.dateMessage ? <span>{formatDateTime(m.dateMessage)}</span> : null}
          </div>
          <div className="mt-0.5 whitespace-pre-wrap text-sm text-ink-800">
            {m.contenu || (
              <span className="text-ink-400">
                {m.hasMedia ? '(média)' : '(sans texte)'}
              </span>
            )}
          </div>
        </>
      )}
      statusBanner={
        statusQuery.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : !status?.enabled ? (
          <Card className="bg-amber-50">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-sm text-amber-800">
                <p className="font-medium">WhatsApp désactivé</p>
                <p className="mt-1">
                  Mets <code className="rounded bg-amber-100 px-1">WHATSAPP_ENABLED=true</code>{' '}
                  dans <code className="rounded bg-amber-100 px-1">backend/.env</code> puis
                  redémarre le backend. Un QR code à scanner apparaîtra ici.
                </p>
              </div>
            </div>
          </Card>
        ) : status.connected ? (
          <Card>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="font-medium text-ink-900">WhatsApp connecté</span>
            </div>
          </Card>
        ) : status.qr ? (
          <Card className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm font-medium text-ink-900">
              Scanne ce QR code avec WhatsApp
            </p>
            <p className="max-w-sm text-xs text-ink-500">
              WhatsApp → Paramètres → Appareils connectés → Connecter un appareil.
            </p>
            <img
              src={status.qr}
              alt="QR code WhatsApp"
              className="h-56 w-56 rounded-md border border-ink-200"
            />
          </Card>
        ) : (
          <Card>
            <div className="flex items-center gap-2 text-sm text-ink-600">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
              {status.message ?? 'Initialisation de WhatsApp en cours…'}
            </div>
          </Card>
        )
      }
    />
  );
}
