import path from 'node:path';
import QRCode from 'qrcode';
import { Client, LocalAuth, type Message } from 'whatsapp-web.js';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { whatsappRepository, type WhatsappMessage } from '../repositories/whatsappRepository';

interface WhatsappStatus {
  enabled: boolean;
  connected: boolean;
  qr: string | null;
  message: string | null;
}

let client: Client | null = null;
let connected = false;
let qrDataUrl: string | null = null;
let statusMessage: string | null = null;

const AUTH_DIR = path.join(process.cwd(), '.wwebjs_auth');

async function storeMessage(msg: Message): Promise<void> {
  try {
    const chat = await msg.getChat();
    const contact = await msg.getContact();
    await whatsappRepository.insert({
      messageId: msg.id._serialized,
      chatId: chat.id._serialized,
      chatNom: chat.name ?? null,
      auteurNom: contact.pushname || contact.name || null,
      auteurNumero: contact.number ?? null,
      contenu: msg.body || null,
      estGroupe: chat.isGroup,
      hasMedia: msg.hasMedia,
      dateMessage: new Date(msg.timestamp * 1000),
    });
  } catch (err) {
    logger.warn({ err }, 'Échec stockage message WhatsApp');
  }
}

/**
 * Démarre le client WhatsApp si WHATSAPP_ENABLED=true. Intégration best-effort
 * via whatsapp-web.js (WhatsApp Web automatisé) : fragile, à réappairer
 * occasionnellement. La session est persistée dans .wwebjs_auth.
 */
export function startWhatsapp(): void {
  if (!env.WHATSAPP_ENABLED) {
    logger.info('WHATSAPP_ENABLED=false — WhatsApp désactivé');
    return;
  }
  if (client) return;

  client = new Client({
    authStrategy: new LocalAuth({ dataPath: AUTH_DIR }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      // En conteneur, on pointe vers le Chromium système (Puppeteer ne télécharge
      // pas son propre binaire dans l'image Docker).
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
        logger.info('QR WhatsApp généré');
      })
      .catch((err) => logger.warn({ err }, 'Échec génération QR WhatsApp'));
  });

  client.on('ready', () => {
    connected = true;
    qrDataUrl = null;
    statusMessage = null;
    logger.info('Client WhatsApp prêt');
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
    logger.warn({ reason }, 'WhatsApp déconnecté');
  });

  client.on('message', (msg) => {
    void storeMessage(msg);
  });

  client.initialize().catch((err) => {
    statusMessage = err instanceof Error ? err.message : 'Échec initialisation WhatsApp';
    logger.error({ err }, 'Échec initialisation WhatsApp');
  });
}

export function stopWhatsapp(): void {
  void client?.destroy();
  client = null;
  connected = false;
  qrDataUrl = null;
}

export const whatsappService = {
  getStatus(): WhatsappStatus {
    return {
      enabled: env.WHATSAPP_ENABLED,
      connected,
      qr: qrDataUrl,
      message: statusMessage,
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
};
