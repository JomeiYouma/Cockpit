import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Settings,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { whatsappApi, type WhatsappChat, type WhatsappMessage } from '@/api/whatsapp';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import { MessagesPanelLayout } from './MessagesPanelLayout';

export function WhatsappPanel() {
  const qc = useQueryClient();
  const [configOpen, setConfigOpen] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['whatsapp', 'status'],
    queryFn: () => whatsappApi.status(),
    refetchInterval: (query) => (query.state.data?.connected ? 60_000 : 5_000),
  });
  const status = statusQuery.data;

  const chatsQuery = useQuery({
    queryKey: ['whatsapp', 'chats'],
    queryFn: () => whatsappApi.listChats(),
    enabled: !!status?.connected,
  });
  const followedCount =
    chatsQuery.data?.items.filter((c) => c.suivi).length ?? 0;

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

  const syncMutation = useMutation({
    mutationFn: () => whatsappApi.sync(),
    onSuccess: (data) => {
      toast.success(
        `Sync : ${data.synced} message(s) sur ${data.chats} chat(s)`,
        data.skipped > 0 ? `${data.skipped} skip` : undefined,
      );
      qc.invalidateQueries({ queryKey: ['whatsapp', 'messages'] });
      qc.invalidateQueries({ queryKey: ['whatsapp', 'chats'] });
    },
    onError: (err) =>
      toast.error('Sync impossible', err instanceof Error ? err.message : 'Erreur'),
  });

  const headerActions =
    status?.connected ? (
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Settings className="h-4 w-4" />}
          onClick={() => setConfigOpen(true)}
        >
          Conversations ({followedCount})
        </Button>
        <Button
          size="sm"
          leftIcon={
            <RefreshCw
              className={cn(
                'h-4 w-4',
                (syncMutation.isPending || status.syncing) && 'animate-spin',
              )}
            />
          }
          onClick={() => syncMutation.mutate()}
          loading={syncMutation.isPending || status.syncing}
          disabled={followedCount === 0}
          title={followedCount === 0 ? 'Configure d\'abord des conversations' : undefined}
        >
          Sync
        </Button>
      </div>
    ) : null;

  return (
    <>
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
        emptyTitle={followedCount === 0 ? 'Aucune conversation sélectionnée' : 'Aucun message'}
        emptyDescription={
          followedCount === 0
            ? 'Clique sur « Conversations » pour choisir les chats à synchroniser.'
            : 'Lance une sync ou attends qu\'un message arrive.'
        }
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
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="font-medium text-ink-900">WhatsApp connecté</span>
                  {followedCount > 0 ? (
                    <Badge tone="brand">{followedCount} chat(s) suivi(s)</Badge>
                  ) : (
                    <Badge tone="warning">Pas encore configuré</Badge>
                  )}
                </div>
                {headerActions}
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

      <ChatsConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        initialChats={chatsQuery.data?.items ?? []}
      />
    </>
  );
}

// ----------------------------------------------------------------------------

interface ChatsConfigModalProps {
  open: boolean;
  onClose: () => void;
  initialChats: WhatsappChat[];
}

function ChatsConfigModal({ open, onClose, initialChats }: ChatsConfigModalProps) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Initialise la sélection à l'ouverture, à partir du flag `suivi` en DB.
  useEffect(() => {
    if (open) {
      setSelected(
        new Set(initialChats.filter((c) => c.suivi).map((c) => c.chatId)),
      );
      setSearch('');
    }
  }, [open, initialChats]);

  const discoverMutation = useMutation({
    mutationFn: () => whatsappApi.discoverChats(),
    onSuccess: (data) => {
      qc.setQueryData(['whatsapp', 'chats'], data);
      toast.success(`${data.items.length} chat(s) trouvé(s)`);
    },
    onError: (err) =>
      toast.error('Découverte impossible', err instanceof Error ? err.message : 'Erreur'),
  });

  const saveMutation = useMutation({
    mutationFn: () => whatsappApi.setFollowed(Array.from(selected)),
    onSuccess: () => {
      toast.success(`${selected.size} conversation(s) suivie(s)`);
      qc.invalidateQueries({ queryKey: ['whatsapp', 'chats'] });
      onClose();
    },
    onError: (err) =>
      toast.error('Sauvegarde impossible', err instanceof Error ? err.message : 'Erreur'),
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return initialChats;
    return initialChats.filter((c) => (c.chatNom ?? c.chatId).toLowerCase().includes(s));
  }, [initialChats, search]);

  const toggle = (chatId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(chatId)) next.delete(chatId);
      else next.add(chatId);
      return next;
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Conversations à synchroniser"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saveMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            disabled={discoverMutation.isPending}
          >
            Enregistrer ({selected.size})
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-ink-600">
            Première sync = 500 messages par conv. Suivantes = 50 messages.
          </p>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              <RefreshCw
                className={cn('h-4 w-4', discoverMutation.isPending && 'animate-spin')}
              />
            }
            onClick={() => discoverMutation.mutate()}
            loading={discoverMutation.isPending}
          >
            Découvrir les chats
          </Button>
        </div>

        <Input
          placeholder="Rechercher une conversation…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {initialChats.length === 0 ? (
          <Card>
            <div className="space-y-2 p-2 text-sm text-ink-600">
              <p className="font-medium text-ink-900">Aucun chat encore découvert</p>
              <p>
                Clique sur « Découvrir les chats » ci-dessus pour récupérer la liste de tes
                conversations WhatsApp.
              </p>
            </div>
          </Card>
        ) : (
          <ul className="max-h-[50vh] overflow-y-auto rounded-md border border-ink-200">
            {filtered.map((c) => (
              <li key={c.chatId} className="border-b border-ink-100 last:border-b-0">
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ink-50">
                  <input
                    type="checkbox"
                    checked={selected.has(c.chatId)}
                    onChange={() => toggle(c.chatId)}
                    className="h-4 w-4 rounded border-ink-300 text-brand-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate text-sm">
                      {c.estGroupe ? <Users className="h-3.5 w-3.5 text-ink-400" /> : null}
                      <span className="truncate font-medium text-ink-900">
                        {c.chatNom || c.chatId}
                      </span>
                      {c.derniereSync ? (
                        <Badge tone="success">
                          Sync {formatDateTime(c.derniereSync)}
                        </Badge>
                      ) : c.suivi ? (
                        <Badge tone="warning">Init en attente</Badge>
                      ) : null}
                    </div>
                  </div>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
