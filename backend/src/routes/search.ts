import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { searchRepository } from '../repositories/searchRepository';

export const searchRouter = Router();
searchRouter.use(authRequired);

const querySchema = z.object({
  q: z.string().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

/**
 * Recherche multi-entités utilisée par la palette globale (Cmd+K).
 * Délègue à `searchRepository` — toutes les requêtes en parallèle.
 */
searchRouter.get('/', validate(querySchema, 'query'), async (req, res, next) => {
  try {
    const { q, limit } = parsed(req, querySchema, 'query');
    const pattern = `%${q}%`;
    const userId = req.user!.idUser;

    const [contacts, organisations, projets, taches, evenements, documents, emails] =
      await Promise.all([
        searchRepository.contacts(pattern, limit),
        searchRepository.organisations(pattern, limit),
        searchRepository.projets(pattern, limit),
        searchRepository.taches(pattern, limit),
        searchRepository.evenements(pattern, limit),
        searchRepository.documents(pattern, limit),
        searchRepository.emails(pattern, limit, userId),
      ]);

    res.json({ contacts, organisations, projets, taches, evenements, documents, emails });
  } catch (err) {
    next(err);
  }
});
