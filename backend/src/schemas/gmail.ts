import { z } from 'zod';

const emailList = z.array(z.string().email()).max(20);

export const sendEmailSchema = z.object({
  to: z.string().email(),
  cc: emailList.optional(),
  bcc: emailList.optional(),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(100_000),
  bodyType: z.enum(['text', 'html']).default('text'),
  idAccount: z.number().int().positive().optional(),
  contactPrincipal: z.number().int().positive().optional(),
  organisationPrincipale: z.number().int().positive().optional(),
  projetPrincipal: z.number().int().positive().optional(),
  templateEmailUtilise: z.number().int().positive().optional(),
});

export const sendFromTemplateSchema = z.object({
  contactId: z.number().int().positive(),
  projetId: z.number().int().positive().optional(),
  evenementId: z.number().int().positive().optional(),
  to: z.string().email().optional(),
  cc: emailList.optional(),
  bcc: emailList.optional(),
  lienDossier: z.string().url().max(500).optional(),
  signature: z.string().max(2000).optional(),
  overrides: z.record(z.string(), z.string()).optional(),
  bodyType: z.enum(['text', 'html']).default('text'),
});
