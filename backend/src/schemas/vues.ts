import { z } from 'zod';
import { paginationSchema } from './common';

export const sansSuiviQuerySchema = paginationSchema.extend({
  moisInactivite: z.coerce.number().int().min(1).max(60).default(6),
});

export const recentesQuerySchema = paginationSchema.extend({
  jours: z.coerce.number().int().min(1).max(365).default(30),
});

export const categorieParamSchema = z.object({
  categorie: z.enum(['pro', 'ami', 'famille', 'gaming', 'autre']),
});
