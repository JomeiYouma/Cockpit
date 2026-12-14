import { Client as BotClient, GatewayIntentBits, Partials, type Message as BotMessage } from 'discord.js';
import {
  Client as SelfBotClient,
  type Message as SelfBotMessage,
} from 'discord.js-selfbot-v13';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { discordRepository, type DiscordMessage } from '../repositories/discordRepository';

type Mode = 'bot' | 'selfbot' | 'disabled';

interface DiscordStatus {
  configured: boolean;
  connected: boolean;
  username: string | null;
  mode: Mode;
}

let botClient: BotClient | null = null;
let selfBotClient: SelfBotClient | null = null;
let mode: Mode = 'disabled';
let connected = false;
let username: string | null = null;

/** Helper shared by both clients: extracts the channel name when available. */
function channelName(msg: BotMessage | SelfBotMessage): string | null {
  const ch = msg.channel as { name?: unknown };
  return typeof ch.name === 'string' ? ch.name : null;
}

/** isDMBased() exists in discord.js but not always in the self-bot fork. */
function isDM(msg: BotMessage | SelfBotMessage): boolean {
  const ch = msg.channel as { type?: unknown; isDMBased?: () => boolean };
  if (typeof ch.isDMBased === 'function') return ch.isDMBased();
  // Fallback: in the Discord API, DMChannel has type === 1 and GroupDMChannel === 3.
  return ch.type === 1 || ch.type === 3 || ch.type === 'DM' || ch.type === 'GROUP_DM';
}

/** Persists a Discord message in the DB. */
async function storeMessage(msg: BotMessage | SelfBotMessage): Promise<void> {
  try {
    if (msg.author.bot) return;
    await discordRepository.insert({
      messageId: msg.id,
      channelId: msg.channelId,
      channelNom: channelName(msg),
      guildNom: msg.guild?.name ?? null,
      auteurId: msg.author.id,
      auteurNom:
        ('globalName' in msg.author && msg.author.globalName) || msg.author.username,
      contenu: msg.content || null,
      estDm: isDM(msg),
      hasAttachments: msg.attachments.size > 0,
      dateMessage: msg.createdAt,
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to store Discord message');
  }
}

/**
 * Starts the Discord client according to the env vars:
 * - DISCORD_USER_TOKEN set → self-bot (reads personal DMs, against the ToS, risk of a ban)
 * - otherwise DISCORD_BOT_TOKEN set → official bot (server channels only)
 * - otherwise → disabled
 */
export function startDiscordBot(): void {
  if (env.DISCORD_USER_TOKEN) {
    startSelfBot(env.DISCORD_USER_TOKEN);
    return;
  }
  if (env.DISCORD_BOT_TOKEN) {
    startBot(env.DISCORD_BOT_TOKEN);
    return;
  }
  logger.info('No Discord token configured (neither DISCORD_USER_TOKEN nor DISCORD_BOT_TOKEN)');
}

function startBot(token: string): void {
  if (botClient) return;
  mode = 'bot';

  botClient = new BotClient({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel],
  });

  botClient.once('ready', (c) => {
    connected = true;
    username = c.user.tag;
    logger.info({ username, mode }, 'Discord bot connected');
  });
  botClient.on('messageCreate', (m) => void storeMessage(m));
  botClient.on('error', (err) => logger.error({ err }, 'Discord client error (bot)'));

  botClient.login(token).catch((err) => {
    connected = false;
    logger.error({ err }, 'Discord bot login failed');
  });
}

function startSelfBot(token: string): void {
  if (selfBotClient) return;
  mode = 'selfbot';

  // checkUpdate disabled, otherwise the library pollutes the logs.
  selfBotClient = new SelfBotClient({ checkUpdate: false } as never);

  selfBotClient.once('ready', () => {
    connected = true;
    const u = selfBotClient!.user;
    username = u ? (u.tag ?? u.username) : null;
    logger.warn(
      { username, mode },
      'Discord self-bot connected: against the ToS, risk of a ban',
    );
  });
  selfBotClient.on('messageCreate', (m) => void storeMessage(m));
  selfBotClient.on('error', (err) =>
    logger.error({ err }, 'Discord client error (self-bot)'),
  );

  selfBotClient.login(token).catch((err) => {
    connected = false;
    logger.error({ err }, 'Discord self-bot login failed (invalid token?)');
  });
}

export function stopDiscordBot(): void {
  void botClient?.destroy();
  void selfBotClient?.destroy();
  botClient = null;
  selfBotClient = null;
  connected = false;
  mode = 'disabled';
}

export const discordService = {
  getStatus(): DiscordStatus {
    return {
      configured: !!env.DISCORD_USER_TOKEN || !!env.DISCORD_BOT_TOKEN,
      connected,
      username,
      mode,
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
