import { apiGet, apiPost } from './client';

export interface DiscordStatus {
  configured: boolean;
  connected: boolean;
  username: string | null;
  mode: 'bot' | 'selfbot' | 'disabled';
}

export interface DiscordMessage {
  idDiscordMessage: number;
  messageId: string;
  channelId: string;
  channelNom: string | null;
  guildNom: string | null;
  auteurId: string | null;
  auteurNom: string | null;
  contenu: string | null;
  estDm: boolean;
  hasAttachments: boolean;
  dateMessage: string | null;
  lu: boolean;
  dateCreation: string;
}

export const discordApi = {
  status: () => apiGet<DiscordStatus>('/api/discord/status'),
  messages: () =>
    apiGet<{ items: DiscordMessage[]; unread: number }>('/api/discord/messages'),
  markRead: (id: number) => apiPost<void>(`/api/discord/messages/${id}/read`),
  markAllRead: () => apiPost<void>('/api/discord/messages/read-all'),
};
