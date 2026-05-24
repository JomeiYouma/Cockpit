import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

const optInt = z.coerce.number().int().positive().optional();
const tagsSchema = z.array(z.string().trim().min(1).max(50)).max(20).optional();

export const listNotesSchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  actif: actifFilterSchema,
  contactAssocie: optInt,
  organisationAssociee: optInt,
  projetAssocie: optInt,
  tacheAssociee: optInt,
});

export const createNoteSchema = z.object({
  titre: z.string().trim().min(1).max(300),
  contenuMarkdown: z.string().max(100_000).optional(),
  tags: tagsSchema,
  contactAssocie: optInt,
  organisationAssociee: optInt,
  projetAssocie: optInt,
  tacheAssociee: optInt,
});

export const updateNoteSchema = z.object({
  titre: z.string().trim().min(1).max(300).optional(),
  contenuMarkdown: z.string().max(100_000).optional(),
  tags: tagsSchema,
  contactAssocie: z.coerce.number().int().positive().nullable().optional(),
  organisationAssociee: z.coerce.number().int().positive().nullable().optional(),
  projetAssocie: z.coerce.number().int().positive().nullable().optional(),
  tacheAssociee: z.coerce.number().int().positive().nullable().optional(),
  actif: z.coerce.boolean().optional(),
});
