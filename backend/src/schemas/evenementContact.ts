import { z } from 'zod';

export const attachEvenementContactSchema = z.object({
  contact: z.number().int().positive(),
  role: z.string().max(150).optional(),
  notes: z.string().max(5000).optional(),
});

export const updateEvenementContactSchema = z
  .object({
    role: z.string().max(150).nullable().optional(),
    notes: z.string().max(5000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const evenementLinkIdsParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  linkId: z.coerce.number().int().positive(),
});
