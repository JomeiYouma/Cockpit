import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { schemaService } from '../services/schemaService';
import { ENTITY_LABELS } from '../schema/nativeFields';
import { NotFoundError, ValidationError } from '../lib/errors';

export const adminSchemaRouter = Router();
adminSchemaRouter.use(authRequired, requireRole('admin'));

const fieldTypeSchema = z.enum(['text', 'textarea', 'number', 'date', 'boolean', 'select']);

const overridesBodySchema = z.object({
  overrides: z.record(
    z.string(),
    z.object({
      label: z.string().min(1).max(120).optional(),
      visible: z.boolean().optional(),
      required: z.boolean().optional(),
      ordre: z.number().int().optional(),
    }),
  ),
});

const createCustomFieldSchema = z.object({
  fieldKey: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z][a-zA-Z0-9_]*$/, 'fieldKey doit être en camelCase'),
  label: z.string().min(1).max(120),
  typeField: fieldTypeSchema,
  options: z.object({ values: z.array(z.string().min(1)).max(50) }).optional(),
  required: z.boolean().optional(),
  ordre: z.number().int().optional(),
});

const updateCustomFieldSchema = z
  .object({
    label: z.string().min(1).max(120).optional(),
    required: z.boolean().optional(),
    ordre: z.number().int().optional(),
    options: z.object({ values: z.array(z.string().min(1)).max(50) }).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Patch vide' });

function ensureValidEntity(t: string): asserts t is Parameters<typeof schemaService.getSchema>[0] {
  if (!schemaService.isValidEntity(t)) {
    throw new NotFoundError(`Entité inconnue : ${t}`);
  }
}

/** Liste les types d'entités gérables. */
adminSchemaRouter.get('/entities', (_req, res) => {
  res.json({
    entities: schemaService.ENTITY_TYPES.map((e) => ({ key: e, label: ENTITY_LABELS[e] })),
  });
});

/** Schéma résolu (natifs + overrides + customs) pour une entité. */
adminSchemaRouter.get('/:entity', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    ensureValidEntity(entity);
    const schema = await schemaService.getSchema(entity);
    res.json({ schema });
  } catch (err) {
    next(err);
  }
});

/** Remplace l'ensemble des overrides natifs d'une entité. */
adminSchemaRouter.put(
  '/:entity/overrides',
  validate(overridesBodySchema, 'body'),
  async (req, res, next) => {
    try {
      const entity = req.params.entity;
      ensureValidEntity(entity);
      const { overrides } = req.body as z.infer<typeof overridesBodySchema>;
      await schemaService.updateOverrides(entity, overrides);
      const schema = await schemaService.getSchema(entity);
      res.json({ schema });
    } catch (err) {
      next(err);
    }
  },
);

/** Ajoute un custom field. */
adminSchemaRouter.post(
  '/:entity/custom-fields',
  validate(createCustomFieldSchema, 'body'),
  async (req, res, next) => {
    try {
      const entity = req.params.entity;
      ensureValidEntity(entity);
      const input = req.body as z.infer<typeof createCustomFieldSchema>;
      // Empêche d'écraser un champ natif
      const schema = await schemaService.getSchema(entity);
      if (schema.fields.some((f) => f.source === 'native' && f.key === input.fieldKey)) {
        throw new ValidationError(
          `La clé "${input.fieldKey}" entre en conflit avec un champ natif`,
        );
      }
      const created = await schemaService.addCustomField(entity, input);
      res.status(201).json({ customField: created });
    } catch (err) {
      next(err);
    }
  },
);

/** MAJ d'un custom field. */
adminSchemaRouter.patch(
  '/:entity/custom-fields/:id',
  validate(updateCustomFieldSchema, 'body'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) throw new ValidationError('id invalide');
      const updated = await schemaService.updateCustomField(
        id,
        req.body as z.infer<typeof updateCustomFieldSchema>,
      );
      if (!updated) throw new NotFoundError('Custom field introuvable');
      res.json({ customField: updated });
    } catch (err) {
      next(err);
    }
  },
);

/** Supprime un custom field. */
adminSchemaRouter.delete('/:entity/custom-fields/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) throw new ValidationError('id invalide');
    const ok = await schemaService.deleteCustomField(id);
    if (!ok) throw new NotFoundError('Custom field introuvable');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
