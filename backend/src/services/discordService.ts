import { Client, GatewayIntentBits, Partials, type Message } from 'discord.js';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { discordRepository, type DiscordMessage } from '../repositories/discordRepository';

interface DiscordStatus {
  configured: boolean;
  connected: boolean;
  username: string | null;
}

let client: Client | null = null;
let connected = false;
let username: string | null = null;

function channelName(msg: Message): string | null {
  const ch = msg.channel;
  return 'name' in ch && typeof ch.name === 'string' ? ch.name : null;
}

/**
 * Démarre le bot Discord si DISCORD_BOT_TOKEN est défini. Le bot capture les
 * messages des salons et DM auxquels il a accès et les stocke en base.
 */
export function startDiscordBot(): void {
  if (!env.DISCORD_BOT_TOKEN) {
    logger.info('DISCORD_BOT_TOKEN absent — bot Discord désactivé');
    return;
  }
  if (client) return;

  client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel],
  });

  client.once('ready', (c) => {
    connected = true;
    username = c.user.tag;
    logger.info({ username }, 'Bot Discord connecté');
  });

  client.on('messageCreate', (msg) => {
    if (msg.author.bot) return; // ignore les bots (dont soi-même)
    void discordRepository
      .insert({
        messageId: msg.id,
        channelId: msg.channelId,
        channelNom: channelName(msg),
        guildNom: msg.guild?.name ?? null,
        auteurId: msg.author.id,
        auteurNom: msg.author.globalName ?? msg.author.username,
        contenu: msg.content || null,
        estDm: msg.channel.isDMBased(),
        hasAttachments: msg.attachments.size > 0,
        dateMessage: msg.createdAt,
      })
      .catch((err) => logger.warn({ err }, 'Échec stockage message Discord'));
  });

  client.on('error', (err) => {
    logger.error({ err }, 'Erreur client Discord');
  });

  client.login(env.DISCORD_BOT_TOKEN).catch((err) => {
    connected = false;
    logger.error({ err }, 'Échec connexion bot Discord');
  });
}

export function stopDiscordBot(): void {
  void client?.destroy();
  client = null;
  connected = false;
}

export const discordService = {
  getStatus(): DiscordStatus {
    return {
      configured: !!env.DISCORD_BOT_TOKEN,
      connected,
      username,
    };
  },

  list(limit = 100): Promise<DiscordMessage[]> {
    return discordRepository.list(limit);
  },

  countUnread(): Promise<number> {
    return discordRepository.countUnread();
  },

  markRead(id: number): Promise<void> {
    return discordRepository.markRead(id);
  },

  markAllRead(): Promise<void> {
    return discordRepository.markAllRead();
  },
};
