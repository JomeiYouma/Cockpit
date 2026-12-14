import { whatsappService } from '../services/whatsappService';

/**
 * Incremental WhatsApp sync: for each chat flagged `suivi`, fetches the
 * latest messages (500 on the first sync, 50 afterwards). Idempotent thanks to
 * ON CONFLICT (message_id) DO NOTHING in the repository.
 *
 * Silently skipped if WhatsApp is not connected (QR code not scanned, or
 * client still initialising).
 */
export async function syncWhatsapp(): Promise<{
  synced: number;
  chats: number;
  skipped: number;
}> {
  const status = whatsappService.getStatus();
  if (!status.enabled || !status.connected) {
    return { synced: 0, chats: 0, skipped: 0 };
  }
  return whatsappService.sync();
}
