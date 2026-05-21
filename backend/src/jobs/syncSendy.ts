import { contactMailingService } from '../services/contactMailingService';
import { logger } from '../config/logger';
import { sendyClient } from '../lib/sendyClient';

export async function syncSendy(): Promise<void> {
  if (!sendyClient.isConfigured()) {
    logger.debug('Sendy non configuré, sync sauté');
    return;
  }
  try {
    const result = await contactMailingService.sync();
    if (result.processed > 0) {
      logger.info(
        { processed: result.processed, succeeded: result.succeeded, failed: result.failed },
        'Job syncSendy terminé',
      );
    }
  } catch (err) {
    logger.error({ err }, 'Échec job syncSendy');
  }
}
