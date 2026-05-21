import { z } from 'zod';
import { paginationSchema } from './common';

export const statutSubscriptionSchema = z.enum([
  'a_synchroniser',
  'synchronise',
  'desinscrit',
  'erreur',
  'bloque',
]);

export const createContactMailingSchema = z.object({
  contact: z.number().int().positive(),
  segment: z.number().int().positive(),
  emailUtilise: z.string().email().max(320).optional(),
  sourceSync: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
});

export const updateContactMailingSchema = z
  .object({
    statutSubscription: statutSubscriptionSchema.optional(),
    emailUtilise: z.string().email().max(320).optional(),
    sourceSync: z.string().max(200).nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listContactMailingQuerySchema = paginationSchema.extend({
  contact: z.coerce.number().int().positive().optional(),
  segment: z.coerce.number().int().positive().optional(),
  statutSubscription: statutSubscriptionSchema.optional(),
});
