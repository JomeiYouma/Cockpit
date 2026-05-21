import { z } from 'zod';

export const roleUserSchema = z.enum(['admin', 'membre', 'lecteur']);

export const updateUserSchema = z
  .object({
    role: roleUserSchema.optional(),
    actif: z.boolean().optional(),
    nomComplet: z.string().min(1).max(200).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const userIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
