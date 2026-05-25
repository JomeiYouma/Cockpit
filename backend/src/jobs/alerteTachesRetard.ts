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
 * Envoie un récap par mail à chaque utilisateur qui a au moins une tâche en
 * retard. L'envoi se fait depuis le compte Gmail de l'utilisateur lui-même
 * (auto-mail) — nécessite donc qu'il ait déjà lié son compte Google.
 *
 * Optimisé : 2 requêtes (tâches en retard + users batch) + N envois de mail.
 * Avant : 1 + N requêtes (findById dans la boucle).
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

  // Batch fetch des users — évite N requêtes findById dans la boucle.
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
      logger.error({ err, userId }, "Échec envoi alerte tâches en retard");
      result.envois_erreur++;
    }
  }

  logger.info({ ...result }, 'Job alerteTachesRetard terminé');
  return result;
}
