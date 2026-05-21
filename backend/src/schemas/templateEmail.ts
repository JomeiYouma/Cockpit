import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const typeMessageSchema = z.enum([
  'presentation_projet',
  'envoi_dossier',
  'remerciement_post_evenement',
  'proposition_visio',
  'relance_simple',
  'suivi_partenariat',
  'envoi_ressources',
  'reponse_institutionnelle',
]);

export const createTemplateSchema = z.object({
  nomTemplate: z.string().min(1).max(200),
  projetAssocie: z.number().int().positive().optional(),
  typeMessage: typeMessageSchema,
  objetEmail: z.string().min(1).max(500),
  corpsTemplate: z.string().min(1).max(50_000),
  lienDossier: z.string().url().max(500).optional(),
  pieceJointeReference: z.string().max(500).optional(),
  signatureType: z.string().max(100).optional(),
  notesUsage: z.string().max(5000).optional(),
});

export const updateTemplateSchema = z
  .object({
    nomTemplate: z.string().min(1).max(200).optional(),
    projetAssocie: z.number().int().positive().nullable().optional(),
    typeMessage: typeMessageSchema.optional(),
    objetEmail: z.string().min(1).max(500).optional(),
    corpsTemplate: z.string().min(1).max(50_000).optional(),
    lienDossier: z.string().url().max(500).nullable().optional(),
    pieceJointeReference: z.string().max(500).nullable().optional(),
    signatureType: z.string().max(100).nullable().optional(),
    notesUsage: z.string().max(5000).nullable().optional(),
    actif: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listTemplatesQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  typeMessage: typeMessageSchema.optional(),
  projetAssocie: z.coerce.number().int().positive().optional(),
  actif: actifFilterSchema,
});

export const renderTemplateSchema = z.object({
  contactId: z.number().int().positive().optional(),
  projetId: z.number().int().positive().optional(),
  evenementId: z.number().int().positive().optional(),
  lienDossier: z.string().url().max(500).optional(),
  signature: z.string().max(2000).optional(),
  overrides: z.record(z.string(), z.string()).optional(),
});
