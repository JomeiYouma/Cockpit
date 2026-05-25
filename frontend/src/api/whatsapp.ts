import { apiGet, apiPost } from './client';

export interface WhatsappStatus {
  enabled: boolean;
  connected: boolean;
  qr: string | null;
  message: string | null;
  syncing: boolean;
}

export interface WhatsappMessage {
  idWhatsappMessage: number;
  messageId: string;
  chatId: string;
  chatNom: string | null;
  auteurNom: string | null;
  auteurNumero: string | null;
  contenu: string | null;
  estGroupe: boolean;
  hasMedia: boolean;
  dateMessage: string | null;
  lu: boolean;
  dateCreation: string;
}

export interface WhatsappChat {
  chatId: string;
  chatNom: string | null;
  estGroupe: boolean;
  suivi: boolean;
  dateDecouverte: string;
  derniereSync: string | null;
}

export const whatsappApi = {
  status: () => apiGet<WhatsappStatus>('/api/whatsapp/status'),
  messages: () =>
    apiGet<{ items: WhatsappMessage[]; unread: number }>('/api/whatsapp/messages'),
  markRead: (id: number) => apiPost<void>(`/api/whatsapp/messages/${id}/read`),
  markAllRead: () => apiPost<void>('/api/whatsapp/messages/read-all'),

  listChats: () => apiGet<{ items: WhatsappChat[] }>('/api/whatsapp/chats'),
  discoverChats: () =>
    apiPost<{ items: WhatsappChat[] }>('/api/whatsapp/chats/discover'),
  setFollowed: (chatIds: string[]) =>
    apiPost<void>('/api/whatsapp/chats/followed', { chatIds }),
  sync: () =>
    apiPost<{ synced: number; chats: number; skipped: number }>('/api/whatsapp/sync'),
};
