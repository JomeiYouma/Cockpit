import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Hash, MessageCircle, Paperclip } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { discordApi, type DiscordMessage } from '@/api/discord';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { MessagesPanelLayout } from './MessagesPanelLayout';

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

  return (
    <MessagesPanelLayout<DiscordMessage>
      unread={messagesQuery.data?.unread ?? 0}
      showList={!!status?.configured && status.connected}
      itemsLoading={messagesQuery.isLoading}
      items={messagesQuery.data?.items ?? []}
      getKey={(m) => m.idDiscordMessage}
      isUnread={(m) => !m.lu}
      onMarkRead={(m) => markReadMutation.mutate(m.idDiscordMessage)}
      onMarkAllRead={() => markAllMutation.mutate()}
      markAllPending={markAllMutation.isPending}
      emptyIcon={<MessageCircle className="h-8 w-8" />}
      emptyTitle="Aucun message"
      emptyDescription="Les messages captés par le bot apparaîtront ici."
      renderRow={(m) => (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span className="font-medium text-ink-900">{m.auteurNom ?? 'Inconnu'}</span>
            <span className="inline-flex items-center gap-0.5">
              {m.estDm ? (
                <MessageCircle className="h-3 w-3" />
              ) : (
                <Hash className="h-3 w-3" />
              )}
              {m.estDm
                ? 'Message privé'
                : [m.guildNom, m.channelNom].filter(Boolean).join(' · ') || 'Salon'}
            </span>
            {m.hasAttachments ? <Paperclip className="h-3 w-3" /> : null}
            {m.dateMessage ? <span>{formatDateTime(m.dateMessage)}</span> : null}
          </div>
          <div className="mt-0.5 whitespace-pre-wrap text-sm text-ink-800">
            {m.contenu || <span className="text-ink-400">(sans texte)</span>}
          </div>
        </>
      )}
      statusBanner={
        statusQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !status?.configured ? (
          <Card className="bg-amber-50">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-sm text-amber-800 space-y-2">
                <p className="font-medium">Discord non configuré</p>
                <p>
                  Deux modes possibles dans <code className="rounded bg-amber-100 px-1">backend/.env</code> :
                </p>
                <ul className="ml-4 list-disc space-y-1">
                  <li>
                    <strong>Self-bot</strong> (lit tes DMs perso, ⚠️ contre TOS Discord,
                    risque de ban) :{' '}
                    <code className="rounded bg-amber-100 px-1">DISCORD_USER_TOKEN=...</code>{' '}
                    (token utilisateur via DevTools Discord →{' '}
                    <code className="rounded bg-amber-100 px-1">localStorage.token</code>).
                  </li>
                  <li>
                    <strong>Bot officiel</strong> (canaux serveurs uniquement, propre) :
                    crée une app sur{' '}
                    <a
                      href="https://discord.com/developers/applications"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      discord.com/developers
                    </a>
                    , active l'intent Message Content, puis{' '}
                    <code className="rounded bg-amber-100 px-1">DISCORD_BOT_TOKEN=...</code>.
                  </li>
                </ul>
              </div>
            </div>
          </Card>
        ) : !status.connected ? (
          <Card className="bg-red-50">
            <div className="flex items-center gap-2 text-sm text-red-800">
              <AlertCircle className="h-5 w-5 shrink-0" />
              Token configuré mais connexion impossible — vérifie le token et redémarre
              le backend.
            </div>
          </Card>
        ) : (
          <Card>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="font-medium text-ink-900">
                {status.mode === 'selfbot' ? 'Self-bot connecté' : 'Bot connecté'}
              </span>
              {status.username ? <Badge tone="neutral">{status.username}</Badge> : null}
              {status.mode === 'selfbot' ? (
                <Badge tone="warning">⚠️ contre TOS</Badge>
              ) : null}
            </div>
          </Card>
        )
      }
    />
  );
}
