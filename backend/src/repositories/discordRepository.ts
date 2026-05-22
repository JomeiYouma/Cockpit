import { query, queryOne } from '../db/client';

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
  dateMessage: Date | null;
  lu: boolean;
  dateCreation: Date;
}

export interface InsertDiscordMessageInput {
  messageId: string;
  channelId: string;
  channelNom: string | null;
  guildNom: string | null;
  auteurId: string | null;
  auteurNom: string | null;
  contenu: string | null;
  estDm: boolean;
  hasAttachments: boolean;
  dateMessage: Date | null;
}

const COLS = `
  id_discord_message, message_id, channel_id, channel_nom, guild_nom,
  auteur_id, auteur_nom, contenu, est_dm, has_attachments, date_message,
  lu, date_creation
`;

export const discordRepository = {
  async insert(input: InsertDiscordMessageInput): Promise<void> {
    await queryOne(
      `INSERT INTO discord_messages
         (message_id, channel_id, channel_nom, guild_nom, auteur_id, auteur_nom,
          contenu, est_dm, has_attachments, date_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (message_id) DO NOTHING`,
      [
        input.messageId,
        input.channelId,
        input.channelNom,
        input.guildNom,
        input.auteurId,
        input.auteurNom,
        input.contenu,
        input.estDm,
        input.hasAttachments,
        input.dateMessage,
      ],
    );
  },

  async list(limit = 100): Promise<DiscordMessage[]> {
    return query<DiscordMessage>(
      `SELECT ${COLS} FROM discord_messages
        ORDER BY date_message DESC NULLS LAST
        LIMIT $1`,
      [limit],
    );
  },

  async countUnread(): Promise<number> {
    const row = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM discord_messages WHERE lu = FALSE`,
    );
    return row ? Number(row.count) : 0;
  },

  async markRead(id: number): Promise<void> {
    await queryOne(`UPDATE discord_messages SET lu = TRUE WHERE id_discord_message = $1`, [
      id,
    ]);
  },

  async markAllRead(): Promise<void> {
    await queryOne(`UPDATE discord_messages SET lu = TRUE WHERE lu = FALSE`);
  },
};
