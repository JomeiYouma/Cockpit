export interface Notification {
  idNotification: number;
  idUser: number;
  type: string;
  titre: string;
  corps: string | null;
  lien: string | null;
  lu: boolean;
  dateCreation: Date;
}

export interface CreateNotificationInput {
  idUser: number;
  type: string;
  titre: string;
  corps?: string | null;
  lien?: string | null;
}
