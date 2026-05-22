import { apiGet, apiPost, apiDelete } from './client';

export interface Notification {
  idNotification: number;
  idUser: number;
  type: string;
  titre: string;
  corps: string | null;
  lien: string | null;
  lu: boolean;
  dateCreation: string;
}

export const notificationsApi = {
  list: () =>
    apiGet<{ items: Notification[]; unread: number }>('/api/notifications'),

  unreadCount: () =>
    apiGet<{ unread: number }>('/api/notifications/unread-count'),

  markRead: (id: number) => apiPost<void>(`/api/notifications/${id}/read`),

  markAllRead: () => apiPost<void>('/api/notifications/read-all'),

  remove: (id: number) => apiDelete<void>(`/api/notifications/${id}`),
};
