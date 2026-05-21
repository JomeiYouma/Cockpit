import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';
import { logger } from '../config/logger';
import { gmailService } from '../services/gmailService';
import { userRepository } from '../repositories/userRepository';
import { auditService } from '../services/auditService';
import { env } from '../config/env';
import { TYPE_ACTION_LABEL } from '../jobs/_actionLabels';

interface OverdueRow {
  idAction: number;
  titreAction: string;
  typeAction: string;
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
      const type = TYPE_ACTION_LABEL[r.typeAction] ?? r.typeAction;
      return `- [${date}] ${r.titreAction} (${type})${ctx ? `\n  ${ctx}` : ''}`;
    })
    .join('\n\n');

  return `Bonjour ${prenom},

Tu as ${rows.length} action${rows.length > 1 ? 's' : ''} en retard sur le CRM Atelier 21 :

${items}

Connecte-toi pour les traiter :
${env.FRONTEND_ORIGIN}/actions?enRetard=true

— CRM Atelier 21 (notification automatique)`;
}

/**
 * Envoie un récap par mail à chaque utilisateur qui a au moins une action en
 * retard. L'envoi se fait depuis le compte Gmail de l'utilisateur lui-même
 * (auto-mail) — nécessite donc qu'il ait déjà loggué une fois pour qu'on ait
 * son refresh_token chiffré en DB.
 */
export async function alerteActionsRetard(): Promise<Result> {
  const result: Result = {
    destinataires: 0,
    envois_ok: 0,
    envois_erreur: 0,
    skipped_sans_token: 0,
  };

  const rowsRes = await pool.query(`
    SELECT a.id_action, a.titre_action, a.type_action, a.date_echeance,
           a.priorite, a.responsable,
           u.nom_complet, u.email,
           c.nom_complet AS contact_nom,
           p.nom_projet AS projet_nom
      FROM actions a
      JOIN users u            ON u.id_user = a.responsable
      LEFT JOIN contacts c    ON c.id_contact = a.contact_associe
      LEFT JOIN projets p     ON p.id_projet = a.projet_associe
     WHERE a.statut_action IN ('a_faire', 'en_cours')
       AND a.date_echeance < CURRENT_DATE
       AND a.responsable IS NOT NULL
       AND u.actif = TRUE
     ORDER BY a.responsable, a.date_echeance ASC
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
          subject: `[CRM A21] ${userRows.length} action(s) en retard`,
          body,
          bodyType: 'text',
        },
        user,
      );
      result.envois_ok++;
      await auditService.log({
        type: 'alert.overdue_actions',
        entiteType: 'user',
        entiteId: userId,
        actorUserId: userId,
        payload: { count: userRows.length, source: 'job:alerteRetard' },
      });
    } catch (err) {
      logger.error({ err, userId }, "Échec envoi alerte actions en retard");
      result.envois_erreur++;
    }
  }

  logger.info({ ...result }, 'Job alerteActionsRetard terminé');
  return result;
}
