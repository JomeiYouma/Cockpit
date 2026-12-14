import path from 'node:path';
import QRCode from 'qrcode';
import { Client, LocalAuth, type Message } from 'whatsapp-web.js';
import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  whatsappRepository,
  type WhatsappChat,
  type WhatsappMessage,
} from '../repositories/whatsappRepository';

interface WhatsappStatus {
  enabled: boolean;
  connected: boolean;
  qr: string | null;
  message: string | null;
  syncing: boolean;
}

let client: Client | null = null;
let connected = false;
let qrDataUrl: string | null = null;
let statusMessage: string | null = null;
let syncing = false;

const INIT_LIMIT = 500;
const INCREMENTAL_LIMIT = 50;

const AUTH_DIR = path.join(process.cwd(), '.wwebjs_auth');

async function storeMessage(msg: Message): Promise<void> {
  const input = await messageToInsert(msg);
  if (input) await whatsappRepository.insert(input);
}

/**
 * Starts the WhatsApp client if WHATSAPP_ENABLED=true. Best-effort integration
 * through whatsapp-web.js (automated WhatsApp Web): fragile, needs to be
 * re-paired now and then. The session is persisted in .wwebjs_auth.
 */
export function startWhatsapp(): void {
  if (!env.WHATSAPP_ENABLED) {
    logger.info('WHATSAPP_ENABLED=false: WhatsApp disabled');
    return;
  }
  if (client) return;

  client = new Client({
    authStrategy: new LocalAuth({ dataPath: AUTH_DIR }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      // In a container, point to the system Chromium (Puppeteer does not
      // download its own binary in the Docker image).
      ...(process.env.PUPPETEER_EXECUTABLE_PATH
        ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH }
        : {}),
    },
  });

  client.on('qr', (qr) => {
    void QRCode.toDataURL(qr)
      .then((url) => {
        qrDataUrl = url;
        statusMessage = 'Scanne le QR code avec WhatsApp sur ton téléphone.';
        logger.info('WhatsApp QR code generated');
      })
      .catch((err) => logger.warn({ err }, 'WhatsApp QR code generation failed'));
  });

  client.on('ready', () => {
    connected = true;
    qrDataUrl = null;
    statusMessage = null;
    logger.info('WhatsApp client ready');
  });

  client.on('authenticated', () => {
    qrDataUrl = null;
  });

  client.on('auth_failure', (msg) => {
    connected = false;
    statusMessage = `Échec d'authentification WhatsApp : ${msg}`;
    logger.error({ msg }, 'WhatsApp auth_failure');
  });

  client.on('disconnected', (reason) => {
    connected = false;
    statusMessage = `Déconnecté : ${reason}`;
    logger.warn({ reason }, 'WhatsApp disconnected');
  });

  client.on('message', (msg) => {
    void storeMessage(msg);
  });

  client.initialize().catch((err) => {
    statusMessage = err instanceof Error ? err.message : 'Échec initialisation WhatsApp';
    logger.error({ err }, 'WhatsApp initialisation failed');
  });
}

export function stopWhatsapp(): void {
  void client?.destroy();
  client = null;
  connected = false;
  qrDataUrl = null;
}

/** Converts a whatsapp-web.js Message into a repository input. */
async function messageToInsert(msg: Message): Promise<Parameters<typeof whatsappRepository.insert>[0] | null> {
  try {
    const chat = await msg.getChat();
    const contact = await msg.getContact();
    return {
      messageId: msg.id._serialized,
      chatId: chat.id._serialized,
      chatNom: chat.name ?? null,
      auteurNom: contact.pushname || contact.name || null,
      auteurNumero: contact.number ?? null,
      contenu: msg.body || null,
      estGroupe: chat.isGroup,
      hasMedia: msg.hasMedia,
      dateMessage: new Date(msg.timestamp * 1000),
    };
  } catch (err) {
    logger.warn({ err }, 'WhatsApp message mapping failed');
    return null;
  }
}

export const whatsappService = {
  getStatus(): WhatsappStatus {
    return {
      enabled: env.WHATSAPP_ENABLED,
      connected,
      qr: qrDataUrl,
      message: statusMessage,
      syncing,
    };
  },

  list(limit = 100): Promise<WhatsappMessage[]> {
    return whatsappRepository.list(limit);
  },

  countUnread(): Promise<number> {
    return whatsappRepository.countUnread();
  },

  markRead(id: number): Promise<void> {
    return whatsappRepository.markRead(id);
  },

  markAllRead(): Promise<void> {
    return whatsappRepository.markAllRead();
  },

  /**
   * Lists every chat seen in WhatsApp Web + upserts them in the DB to keep
   * their "suivi" status. Returns the merged DB + WhatsApp list.
   */
  async discoverChats(): Promise<WhatsappChat[]> {
    if (!client || !connected) {
      throw new Error('Client WhatsApp non connecté');
    }
    const chats = await client.getChats();
    for (const c of chats) {
      await whatsappRepository.upsertChat({
        chatId: c.id._serialized,
        chatNom: c.name ?? null,
        estGroupe: c.isGroup,
      });
    }
    return whatsappRepository.listChats();
  },

  listChats(): Promise<WhatsappChat[]> {
    return whatsappRepository.listChats();
  },

  async setFollowed(chatIds: string[]): Promise<void> {
    await whatsappRepository.setFollowedChats(chatIds);
  },

  /**
   * Syncs the messages of the followed chats. 500 messages per chat on the
   * first sync (derniere_sync NULL), 50 on later ones.
   */
  async sync(): Promise<{ synced: number; chats: number; skipped: number }> {
    if (!client || !connected) {
      throw new Error('Client WhatsApp non connecté');
    }
    if (syncing) {
      return { synced: 0, chats: 0, skipped: 0 };
    }
    syncing = true;
    let synced = 0;
    let skipped = 0;
    let chatsCount = 0;
    try {
      const followed = await whatsappRepository.listFollowedChats();
      for (const chat of followed) {
        chatsCount++;
        const limit = chat.derniereSync === null ? INIT_LIMIT : INCREMENTAL_LIMIT;
        try {
          // Get the live Chat from the client (the DB chat is a snapshot).
          const liveChat = await client.getChatById(chat.chatId);
          const msgs = await liveChat.fetchMessages({ limit });
          for (const m of msgs) {
            const input = await messageToInsert(m);
            if (!input) {
              skipped++;
              continue;
            }
            await whatsappRepository.insert(input);
            synced++;
          }
          await whatsappRepository.markChatSynced(chat.chatId);
          logger.info(
            { chatId: chat.chatId, chatNom: chat.chatNom, count: msgs.length, limit },
            'Sync WhatsApp chat',
          );
        } catch (err) {
          logger.warn(
            { err, chatId: chat.chatId, chatNom: chat.chatNom },
            'WhatsApp chat sync failed',
          );
        }
      }
      return { synced, chats: chatsCount, skipped };
    } finally {
      syncing = false;
    }
  },
};
