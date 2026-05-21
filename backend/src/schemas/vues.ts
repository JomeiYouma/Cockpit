import { z } from 'zod';
import { paginationSchema } from './common';

export const sansSuiviQuerySchema = paginationSchema.extend({
  moisInactivite: z.coerce.number().int().min(1).max(60).default(6),
});

export const recentesQuerySchema = paginationSchema.extend({
  jours: z.coerce.number().int().min(1).max(365).default(30),
});

export const metierParamSchema = z.object({
  metier: z.enum([
    'presse',
    'financeurs',
    'chercheurs',
    'intervenants',
    'collectivites',
    'universites',
    'festivals',
    'medias',
    'laboratoires',
    'entreprises',
    'fondations',
  ]),
});
