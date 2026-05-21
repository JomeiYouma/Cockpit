import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';
import { logger } from '../config/logger';
import { gmailService } from '../services/gmailService';
import { userRepository } from '../repositories/userRepository';
import { auditService } from '../services/auditService';
import { env } from '../config/env';
import { TYPE_TACHE_LABEL } from './_tacheLabels';

interface OverdueRow {
  idTache: number;
  titreTache: string;
  typeTache: string;
  dateEcheance: string | null;
  priorite: string | null;
  responsable: number;
  nomComplet: string;
  email: string;
  contactNom: string | null;
  projetNom: string | null;
}

interface Result {
  destinataires: number;
  envois_ok: number;
  envois_erreur: number;
  skipped_sans_token: number;
}

function buildBody(prenom: string, rows: OverdueRow[]): string {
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
 */
export async function alerteTachesRetard(): Promise<Result> {
  const result: Result = {
    destinataires: 0,
    envois_ok: 0,
    envois_erreur: 0,
    skipped_sans_token: 0,
  };

  const rowsRes = await pool.query(`
    SELECT t.id_tache, t.titre_tache, t.type_tache, t.date_echeance,
           t.priorite, t.responsable,
           u.nom_complet, u.email,
           c.nom_complet AS contact_nom,
           p.nom_projet AS projet_nom
      FROM taches t
      JOIN users u            ON u.id_user = t.responsable
      LEFT JOIN contacts c    ON c.id_contact = t.contact_associe
      LEFT JOIN projets p     ON p.id_projet = t.projet_associe
     WHERE t.statut_tache IN ('a_faire', 'en_cours')
       AND t.date_echeance < CURRENT_DATE
       AND t.responsable IS NOT NULL
       AND u.actif = TRUE
     ORDER BY t.responsable, t.date_echeance ASC
  `);
  const rows = rowsToCamel<OverdueRow>(rowsRes.rows);

  const byUser = new Map<number, OverdueRow[]>();
  for (const r of rows) {
    const arr = byUser.get(r.responsable) ?? [];
    arr.push(r);
    byUser.set(r.responsable, arr);
  }
  result.destinataires = byUser.size;

  for (const [userId, userRows] of byUser) {
    const tokens = await userRepository.getGoogleTokens(userId);
    if (!tokens.refreshToken) {
      logger.warn({ userId }, "Pas de refresh_token Gmail — alerte non envoyée");
      result.skipped_sans_token++;
      continue;
    }
    const user = await userRepository.findById(userId);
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
