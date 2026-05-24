import { notionService } from '../services/notionService';

export async function syncNotion(): Promise<{ synced: number; skipped: number }> {
  const status = notionService.getStatus();
  if (!status.configured) {
    return { synced: 0, skipped: 0 };
  }
  return notionService.sync();
}
