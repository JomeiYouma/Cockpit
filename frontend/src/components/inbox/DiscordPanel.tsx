import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Hash, MessageCircle, Paperclip } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { discordApi } from '@/api/discord';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function DiscordPanel() {
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['discord', 'status'],
    queryFn: () => discordApi.status(),
  });
  const status = statusQuery.data;

  const messagesQuery = useQuery({
    queryKey: ['discord', 'messages'],
    queryFn: () => discordApi.messages(),
    enabled: !!status?.configured,
    refetchInterval: 60_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => discordApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['discord', 'messages'] }),
  });
  const markAllMutation = useMutation({
    mutationFn: () => discordApi.markAllRead(),
    onSuccess: () => {
      toast.success('Tout marqué comme lu');
      qc.invalidateQueries({ queryKey: ['discord', 'messages'] });
    },
  });

  const items = messagesQuery.data?.items ?? [];
  const unread = messagesQuery.data?.unread ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 overflow-y-auto pb-4">
      {unread > 0 ? (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            loading={markAllMutation.isPending}
          >
            Tout marquer lu
          </Button>
        </div>
      ) : null}

      {statusQuery.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : !status?.configured ? (
        <Card className="bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">Bot Discord non configuré</p>
              <p className="mt-1">
                Crée une application sur{' '}
                <a
                  href="https://discord.com/developers/applications"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  discord.com/developers
                </a>
                , ajoute un bot, active l'intent « Message Content », puis mets son
                token dans <code className="rounded bg-amber-100 px-1">DISCORD_BOT_TOKEN</code>{' '}
                (backend/.env) et invite le bot sur tes serveurs.
              </p>
            </div>
          </div>
        </Card>
      ) : !status.connected ? (
        <Card className="bg-red-50">
          <div className="flex items-center gap-2 text-sm text-red-800">
            <AlertCircle className="h-5 w-5 shrink-0" />
            Bot configuré mais non connecté — vérifie le token et redémarre le backend.
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span className="font-medium text-ink-900">Bot connecté</span>
            {status.username ? <Badge tone="neutral">{status.username}</Badge> : null}
          </div>
        </Card>
      )}

      {status?.configured && status.connected ? (
        <Card className="space-y-1 p-2">
          {messagesQuery.isLoading ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<MessageCircle className="h-8 w-8" />}
              title="Aucun message"
              description="Les messages captés par le bot apparaîtront ici."
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {items.map((m) => (
                <li
                  key={m.idDiscordMessage}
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
                        {m.auteurNom ?? 'Inconnu'}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        {m.estDm ? (
                          <MessageCircle className="h-3 w-3" />
                        ) : (
                          <Hash className="h-3 w-3" />
                        )}
                        {m.estDm
                          ? 'Message privé'
                          : [m.guildNom, m.channelNom].filter(Boolean).join(' · ') ||
                            'Salon'}
                      </span>
                      {m.hasAttachments ? <Paperclip className="h-3 w-3" /> : null}
                      {m.dateMessage ? <span>{formatDateTime(m.dateMessage)}</span> : null}
                    </div>
                    <div className="mt-0.5 whitespace-pre-wrap text-sm text-ink-800">
                      {m.contenu || <span className="text-ink-400">(sans texte)</span>}
                    </div>
                  </div>
                  {!m.lu ? (
                    <button
                      onClick={() => markReadMutation.mutate(m.idDiscordMessage)}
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
      ) : null}
    </div>
  );
}
