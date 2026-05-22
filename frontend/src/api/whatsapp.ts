import { apiGet, apiPost } from './client';

export interface WhatsappStatus {
  enabled: boolean;
  connected: boolean;
  qr: string | null;
  message: string | null;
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

export const whatsappApi = {
  status: () => apiGet<WhatsappStatus>('/api/whatsapp/status'),
  messages: () =>
    apiGet<{ items: WhatsappMessage[]; unread: number }>('/api/whatsapp/messages'),
  markRead: (id: number) => apiPost<void>(`/api/whatsapp/messages/${id}/read`),
  markAllRead: () => apiPost<void>('/api/whatsapp/messages/read-all'),
};
