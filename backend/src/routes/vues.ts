import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { vuesRepository } from '../repositories/vuesRepository';
import { paginationSchema } from '../schemas/common';
import {
  sansSuiviQuerySchema,
  recentesQuerySchema,
  categorieParamSchema,
} from '../schemas/vues';

export const vuesRouter = Router();

vuesRouter.use(authRequired);

vuesRouter.get(
  '/contacts-a-qualifier',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = parsed(req, paginationSchema, 'query');
      const result = await vuesRepository.contactsAQualifier(page, pageSize);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

vuesRouter.get(
  '/contacts-sans-suivi',
  validate(sansSuiviQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize, moisInactivite } = parsed(req, sansSuiviQuerySchema, 'query');
      const result = await vuesRepository.contactsSansSuivi(moisInactivite, page, pageSize);
      res.json({ ...result, moisInactivite });
    } catch (err) {
      next(err);
    }
  },
);

vuesRouter.get(
  '/interactions-recentes',
  validate(recentesQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize, jours } = parsed(req, recentesQuerySchema, 'query');
      const result = await vuesRepository.interactionsRecentes(jours, page, pageSize);
      res.json({ ...result, jours });
    } catch (err) {
      next(err);
    }
  },
);

vuesRouter.get(
  '/taches-cette-semaine',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = parsed(req, paginationSchema, 'query');
      const result = await vuesRepository.tachesCetteSemaine(page, pageSize);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

vuesRouter.get(
  '/taches-en-retard',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = parsed(req, paginationSchema, 'query');
      const result = await vuesRepository.tachesEnRetard(page, pageSize);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

vuesRouter.get(
  '/par-categorie/:categorie',
  validate(categorieParamSchema, 'params'),
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { categorie } = parsed(req, categorieParamSchema, 'params');
      const { page, pageSize } = parsed(req, paginationSchema, 'query');
      const result = await vuesRepository.contactsParCategorie(categorie, page, pageSize);
      res.json({ kind: 'contacts', categorie, ...result });
    } catch (err) {
      next(err);
    }
  },
);
