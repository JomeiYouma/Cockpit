import { logger } from '../config/logger';
import { gmailService } from '../services/gmailService';
import { auditService } from '../services/auditService';
import { tacheRepository, type TacheOverdueDetail } from '../repositories/tacheRepository';
import { userRepository } from '../repositories/userRepository';
import { env } from '../config/env';
import { TYPE_TACHE_LABEL } from './_tacheLabels';

interface Result {
  destinataires: number;
  envois_ok: number;
  envois_erreur: number;
}

function buildBody(prenom: string, rows: TacheOverdueDetail[]): string {
  const items = rows
    .map((r) => {
      const ctx = [
        r.contactNom ? `Contact : ${r.contactNom}` : null,
        r.projetNom ? `Projet : ${r.projetNom}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const date = r.dateEcheance ? new Date(r.dateEcheance).toLocaleDateString('fr-FR') : '?';
      const type = TYPE_TACHE_LABEL[r.typeTache] ?? r.typeTache;
      return `- [${date}] ${r.titreTache} (${type})${ctx ? `\n  ${ctx}` : ''}`;
    })
    .join('\n\n');

  return `Bonjour ${prenom},

Tu as ${rows.length} tâche${rows.length > 1 ? 's' : ''} en retard sur Cockpit :

${items}

Connecte-toi pour les traiter :
${env.FRONTEND_ORIGIN}/taches?enRetard=true

— Cockpit (notification automatique)`;
}

/**
 * Sends a summary e-mail to every user with at least one overdue task.
 * The e-mail is sent from the user's own Gmail account (self-mail), so the
 * user must already have linked a Google account.
 * Two queries (overdue tasks + batched users) + N e-mails, instead of
 * 1 + N queries with findById in the loop.
 */
export async function alerteTachesRetard(): Promise<Result> {
  const result: Result = {
    destinataires: 0,
    envois_ok: 0,
    envois_erreur: 0,
  };

  const rows = await tacheRepository.listOverdueWithDetails();

  const byUser = new Map<number, TacheOverdueDetail[]>();
  for (const r of rows) {
    const arr = byUser.get(r.responsable) ?? [];
    arr.push(r);
    byUser.set(r.responsable, arr);
  }
  result.destinataires = byUser.size;

  // Batch-fetch the users to avoid N findById queries in the loop.
  const users = await userRepository.findByIds([...byUser.keys()]);
  const usersById = new Map(users.map((u) => [u.idUser, u]));

  for (const [userId, userRows] of byUser) {
    const user = usersById.get(userId);
    if (!user) {
      result.envois_erreur++;
      continue;
    }
    const prenom = user.nomComplet.split(' ')[0] ?? user.nomComplet;
    const body = buildBody(prenom, userRows);

    try {
      await gmailService.send(
        {
          to: user.email,
          subject: `[Cockpit] ${userRows.length} tâche(s) en retard`,
          body,
          bodyType: 'text',
        },
        user,
      );
      result.envois_ok++;
      await auditService.log({
        type: 'alert.overdue_taches',
        entiteType: 'user',
        entiteId: userId,
        actorUserId: userId,
        payload: { count: userRows.length, source: 'job:alerteRetard' },
      });
    } catch (err) {
      logger.error({ err, userId }, 'Failed to send the overdue tasks alert');
      result.envois_erreur++;
    }
  }

  logger.info({ ...result }, 'alerteTachesRetard job finished');
  return result;
}
