import { whatsappService } from '../services/whatsappService';

/**
 * Sync incrémental WhatsApp : pour chaque chat marqué `suivi`, récupère les
 * derniers messages (500 au premier sync, 50 ensuite). Idempotent grâce au
 * ON CONFLICT (message_id) DO NOTHING côté repo.
 *
 * Skip silencieusement si WhatsApp n'est pas connecté (QR pas scanné, ou client
 * en cours d'init).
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
