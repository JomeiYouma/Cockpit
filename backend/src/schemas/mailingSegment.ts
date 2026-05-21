import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const typeSegmentSchema = z.enum([
  'newsletter_generale',
  'programme',
  'evenementiel',
  'partenaires',
  'presse',
]);

export const createMailingSegmentSchema = z.object({
  nomSegment: z.string().min(1).max(200),
  typeSegment: typeSegmentSchema.optional(),
  projetAssocie: z.number().int().positive().optional(),
  sendyListId: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
});

export const updateMailingSegmentSchema = z
  .object({
    nomSegment: z.string().min(1).max(200).optional(),
    typeSegment: typeSegmentSchema.nullable().optional(),
    projetAssocie: z.number().int().positive().nullable().optional(),
    sendyListId: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).nullable().optional(),
    actif: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listMailingSegmentsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  projetAssocie: z.coerce.number().int().positive().optional(),
  actif: actifFilterSchema,
});
