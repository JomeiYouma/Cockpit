import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, MessageCircle, Paperclip, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { whatsappApi } from '@/api/whatsapp';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function WhatsappPage() {
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['whatsapp', 'status'],
    queryFn: () => whatsappApi.status(),
    // Rafraîchit souvent tant qu'on n'est pas connecté (le QR tourne).
    refetchInterval: (query) =>
      query.state.data?.connected ? 60_000 : 5_000,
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

  const items = messagesQuery.data?.items ?? [];
  const unread = messagesQuery.data?.unread ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">WhatsApp</h1>
          <p className="text-sm text-ink-500">
            Messages reçus, via WhatsApp Web (intégration best-effort).
          </p>
        </div>
        {status?.connected && unread > 0 ? (
          <Button
            variant="secondary"
            onClick={() => markAllMutation.mutate()}
            loading={markAllMutation.isPending}
          >
            Tout marquer lu
          </Button>
        ) : null}
      </div>

      {statusQuery.isLoading ? (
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
        <>
          <Card>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="font-medium text-ink-900">WhatsApp connecté</span>
            </div>
          </Card>
          <Card className="p-2">
            {messagesQuery.isLoading ? (
              <div className="space-y-2 p-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon={<MessageCircle className="h-8 w-8" />}
                title="Aucun message"
                description="Les messages reçus apparaîtront ici."
              />
            ) : (
              <ul className="divide-y divide-ink-100">
                {items.map((m) => (
                  <li
                    key={m.idWhatsappMessage}
                    className={cn(
                      'flex items-start gap-2 px-2 py-2.5',
                      !m.lu && 'bg-brand-50/50',
                    )}
                  >
                    {!m.lu ? (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                    ) : (
                      <span className="mt-1.5 h-2 w-2 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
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
                    </div>
                    {!m.lu ? (
                      <button
                        onClick={() => markReadMutation.mutate(m.idWhatsappMessage)}
                        className="shrink-0 rounded p-1 text-ink-400 hover:bg-ink-200 hover:text-ink-700"
                        title="Marquer lu"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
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
      )}
    </div>
  );
}
