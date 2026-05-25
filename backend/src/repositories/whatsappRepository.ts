import { query, queryOne } from '../db/client';

export interface WhatsappChat {
  chatId: string;
  chatNom: string | null;
  estGroupe: boolean;
  suivi: boolean;
  dateDecouverte: Date;
  derniereSync: Date | null;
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
  dateMessage: Date | null;
  lu: boolean;
  dateCreation: Date;
}

export interface InsertWhatsappMessageInput {
  messageId: string;
  chatId: string;
  chatNom: string | null;
  auteurNom: string | null;
  auteurNumero: string | null;
  contenu: string | null;
  estGroupe: boolean;
  hasMedia: boolean;
  dateMessage: Date | null;
}

const COLS = `
  id_whatsapp_message, message_id, chat_id, chat_nom, auteur_nom, auteur_numero,
  contenu, est_groupe, has_media, date_message, lu, date_creation
`;

export const whatsappRepository = {
  async insert(input: InsertWhatsappMessageInput): Promise<void> {
    await queryOne(
      `INSERT INTO whatsapp_messages
         (message_id, chat_id, chat_nom, auteur_nom, auteur_numero, contenu,
          est_groupe, has_media, date_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (message_id) DO NOTHING`,
      [
        input.messageId,
        input.chatId,
        input.chatNom,
        input.auteurNom,
        input.auteurNumero,
        input.contenu,
        input.estGroupe,
        input.hasMedia,
        input.dateMessage,
      ],
    );
  },

  async list(limit = 100): Promise<WhatsappMessage[]> {
    return query<WhatsappMessage>(
      `SELECT ${COLS} FROM whatsapp_messages
        ORDER BY date_message DESC NULLS LAST
        LIMIT $1`,
      [limit],
    );
  },

  async countUnread(): Promise<number> {
    const row = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM whatsapp_messages WHERE lu = FALSE`,
    );
    return row ? Number(row.count) : 0;
  },

  async markRead(id: number): Promise<void> {
    await queryOne(
      `UPDATE whatsapp_messages SET lu = TRUE WHERE id_whatsapp_message = $1`,
      [id],
    );
  },

  async markAllRead(): Promise<void> {
    await queryOne(`UPDATE whatsapp_messages SET lu = TRUE WHERE lu = FALSE`);
  },

  // ---------- whatsapp_chats ----------

  async listChats(): Promise<WhatsappChat[]> {
    return query<WhatsappChat>(
      `SELECT chat_id, chat_nom, est_groupe, suivi, date_decouverte, derniere_sync
         FROM whatsapp_chats
        ORDER BY suivi DESC, chat_nom ASC NULLS LAST`,
    );
  },

  async listFollowedChats(): Promise<WhatsappChat[]> {
    return query<WhatsappChat>(
      `SELECT chat_id, chat_nom, est_groupe, suivi, date_decouverte, derniere_sync
         FROM whatsapp_chats
        WHERE suivi = TRUE
        ORDER BY chat_nom ASC NULLS LAST`,
    );
  },

  /** Upsert d'un chat découvert (rafraîchit nom/est_groupe sans toucher suivi). */
  async upsertChat(input: {
    chatId: string;
    chatNom: string | null;
    estGroupe: boolean;
  }): Promise<void> {
    await queryOne(
      `INSERT INTO whatsapp_chats (chat_id, chat_nom, est_groupe)
       VALUES ($1, $2, $3)
       ON CONFLICT (chat_id) DO UPDATE
         SET chat_nom   = EXCLUDED.chat_nom,
             est_groupe = EXCLUDED.est_groupe`,
      [input.chatId, input.chatNom, input.estGroupe],
    );
  },

  /** Replace toute la sélection : marque suivi=TRUE pour la liste, FALSE pour les autres. */
  async setFollowedChats(chatIds: string[]): Promise<void> {
    await queryOne(
      `UPDATE whatsapp_chats
          SET suivi = (chat_id = ANY($1::text[]))`,
      [chatIds],
    );
  },

  async markChatSynced(chatId: string): Promise<void> {
    await queryOne(
      `UPDATE whatsapp_chats SET derniere_sync = now() WHERE chat_id = $1`,
      [chatId],
    );
  },
};
