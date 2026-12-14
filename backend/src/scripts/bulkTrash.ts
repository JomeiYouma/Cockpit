/**
 * One-shot script: deletes (provider trash + Cockpit DB) the threads that
 * match sorting criteria (spam + noisy senders). Run with:
 *
 *   npx tsx src/scripts/bulkTrash.ts
 *
 * Threads are passed one by one to `inboxService.trashThread`. On Gmail the
 * quota is plenty; on IMAP the connection is opened/closed for each thread
 * (fine for a one-shot: slow but robust).
 */
import { query } from '../db/client';
import { userRepository } from '../repositories/userRepository';
import { inboxService } from '../services/inboxService';
import { logger } from '../config/logger';

const SPAM_SENDERS_AUTO = [
  'accounts@roblox.com',
  'noreply@connect.sncf',
  'no-reply@roblox.com',
  'users-alertes@pap.fr',
  'hello@email.feverup.com',
  'temu@eu.temuemail.com',
  'recommendations@discover.pinterest.com',
  'ne-pas-repondre@bankin.com',
  'monidentifiant@sncf.com',
  'support@passculture.app',
  'position-tracking@semrush.com',
  'pinbot@legal.pinterest.com',
  'noreply.news@e-mail.hoyoverse.com',
  'recommendations@inspire.pinterest.com',
  'alert@indeed.com',
  'recommendations@explore.pinterest.com',
  'hello@notification.joko.com',
];

async function main(): Promise<void> {
  // The app is single-user for now; take the first active user.
  const users = await query<{ idUser: number }>(
    `SELECT id_user FROM users WHERE actif = TRUE ORDER BY id_user LIMIT 1`,
  );
  const userRow = users[0];
  if (!userRow) {
    logger.error('No active user, aborting');
    process.exit(1);
  }
  const user = await userRepository.findById(userRow.idUser);
  if (!user) {
    logger.error({ idUser: userRow.idUser }, 'User not found, aborting');
    process.exit(1);
  }

  // Select every target thread owned by this user.
  const targets = await query<{ idThread: number; account: string; subject: string | null }>(
    `
    SELECT DISTINCT t.id_thread, a.email AS account, t.subject
    FROM email_threads t
    JOIN email_accounts a ON a.id_account = t.id_account
    LEFT JOIN email_messages m ON m.id_thread = t.id_thread
    WHERE a.id_user = $1
      AND (
        t.categorie = 'spam'
        OR m.from_email = ANY($2::text[])
      )
    ORDER BY t.id_thread
    `,
    [user.idUser, SPAM_SENDERS_AUTO],
  );

  logger.info({ count: targets.length }, 'Threads to delete');

  let ok = 0;
  let ko = 0;
  for (const [i, t] of targets.entries()) {
    try {
      await inboxService.trashThread(t.idThread, user);
      ok += 1;
      if (i % 25 === 0) {
        logger.info(
          { i: i + 1, total: targets.length, account: t.account, subject: t.subject },
          'Progress',
        );
      }
    } catch (err) {
      ko += 1;
      logger.warn(
        { err, idThread: t.idThread, account: t.account, subject: t.subject },
        'Trash failed',
      );
    }
  }

  logger.info({ ok, ko, total: targets.length }, 'Bulk trash finished');
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err }, 'Crash bulkTrash');
  process.exit(1);
});
