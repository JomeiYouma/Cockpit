import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  EvenementEquipe,
  EvenementEquipeWithUser,
} from '../domain/evenementEquipe';

export const evenementEquipeRepository = {
  async findById(id: number): Promise<EvenementEquipe | null> {
    return queryOne<EvenementEquipe>(
      `SELECT id_evenement_equipe, evenement, user_interne
         FROM evenements_equipe
        WHERE id_evenement_equipe = $1`,
      [id],
    );
  },

  async listByEvenement(evenementId: number): Promise<EvenementEquipeWithUser[]> {
    return query<EvenementEquipeWithUser>(
      `SELECT
         ee.id_evenement_equipe AS "idEvenementEquipe",
         ee.user_interne        AS "userInterne",
         json_build_object(
           'idUser', u.id_user,
           'email', u.email,
           'nomComplet', u.nom_complet,
           'role', u.role,
           'actif', u.actif
         ) AS "user"
       FROM evenements_equipe ee
       JOIN users u ON u.id_user = ee.user_interne
      WHERE ee.evenement = $1
      ORDER BY u.nom_complet ASC`,
      [evenementId],
    );
  },

  async insert(evenementId: number, userInterneId: number): Promise<EvenementEquipe> {
    try {
      const row = await queryOne<EvenementEquipe>(
        `INSERT INTO evenements_equipe (evenement, user_interne)
         VALUES ($1, $2)
         RETURNING id_evenement_equipe, evenement, user_interne`,
        [evenementId, userInterneId],
      );
      if (!row) throw new Error('INSERT evenements_equipe a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(linkId: number): Promise<boolean> {
    const row = await queryOne<{ id_evenement_equipe: number }>(
      `DELETE FROM evenements_equipe
        WHERE id_evenement_equipe = $1
        RETURNING id_evenement_equipe`,
      [linkId],
    );
    return row !== null;
  },
};
