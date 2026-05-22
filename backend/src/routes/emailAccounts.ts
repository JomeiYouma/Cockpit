import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { auditService } from '../services/auditService';
import { mailSendService } from '../services/mailSendService';
import { testImapConnection } from '../lib/imapClient';
import { NotFoundError, ValidationError } from '../lib/errors';
import { idParamSchema } from '../schemas/common';

export const emailAccountsRouter = Router();

emailAccountsRouter.use(authRequired);

/** Liste les comptes mail connectés du user. */
emailAccountsRouter.get('/', async (req, res, next) => {
  try {
    const accounts = await emailAccountRepository.listByUser(req.user!.idUser);
    res.json({ accounts });
  } catch (err) {
    next(err);
  }
});

const createImapSchema = z.object({
  email: z.string().email().max(320),
  displayName: z.string().max(200).optional(),
  sphere: z.enum(['pro', 'perso']).default('perso'),
  imapHost: z.string().min(1).max(255),
  imapPort: z.number().int().min(1).max(65535),
  imapUser: z.string().min(1).max(320),
  imapPassword: z.string().min(1).max(500),
  imapTls: z.boolean().default(true),
  smtpHost: z.string().max(255).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
});

/** Connecte un compte IMAP (teste la connexion avant de créer le compte). */
emailAccountsRouter.post(
  '/imap',
  validate(createImapSchema, 'body'),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof createImapSchema>;
      const creds = {
        host: body.imapHost,
        port: body.imapPort,
        user: body.imapUser,
        password: body.imapPassword,
        tls: body.imapTls,
      };

      try {
        await testImapConnection(creds);
      } catch (err) {
        throw new ValidationError(
          `Connexion IMAP impossible : ${err instanceof Error ? err.message : 'erreur'}`,
        );
      }

      const account = await emailAccountRepository.createImapAccount({
        idUser: req.user!.idUser,
        email: body.email.toLowerCase(),
        displayName: body.displayName ?? null,
        sphere: body.sphere,
        imapHost: body.imapHost,
        imapPort: body.imapPort,
        imapUser: body.imapUser,
        imapPassword: body.imapPassword,
        imapTls: body.imapTls,
        smtpHost: body.smtpHost,
        smtpPort: body.smtpPort,
        smtpSecure: body.smtpSecure,
      });

      await auditService.log({
        type: 'email_account.imap.connected',
        entiteType: 'email_account',
        entiteId: account.idAccount,
        actorUserId: req.user!.idUser,
        payload: { email: account.email, host: body.imapHost },
        req,
      });

      res.status(201).json({ account });
    } catch (err) {
      next(err);
    }
  },
);

const updateSchema = z.object({
  sphere: z.enum(['pro', 'perso']),
});

/** Met à jour la sphère (pro/perso) d'un compte. */
emailAccountsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const owned = await emailAccountRepository.findOwned(id, req.user!.idUser);
      if (!owned) throw new NotFoundError('Compte mail introuvable');

      const { sphere } = req.body as { sphere: 'pro' | 'perso' };
      const updated = await emailAccountRepository.updateSphere(id, sphere);

      await auditService.log({
        type: 'email_account.update',
        entiteType: 'email_account',
        entiteId: id,
        actorUserId: req.user!.idUser,
        payload: { sphere },
        req,
      });
      res.json({ account: updated });
    } catch (err) {
      next(err);
    }
  },
);

/** Déconnecte un compte mail (supprime le compte + ses threads/messages en cascade). */
emailAccountsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const owned = await emailAccountRepository.findOwned(id, req.user!.idUser);
      if (!owned) throw new NotFoundError('Compte mail introuvable');

      await emailAccountRepository.delete(id);
      await auditService.log({
        type: 'email_account.delete',
        entiteType: 'email_account',
        entiteId: id,
        actorUserId: req.user!.idUser,
        payload: { email: owned.email },
        req,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

const sendSchema = z.object({
  to: z.string().email(),
  cc: z.array(z.string().email()).max(20).optional(),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(100_000),
  bodyType: z.enum(['text', 'html']).optional(),
  inReplyTo: z.string().max(500).optional(),
  references: z.string().max(4000).optional(),
});

/** Envoie un email depuis ce compte (Gmail API ou SMTP selon le provider). */
emailAccountsRouter.post(
  '/:id/send',
  validate(idParamSchema, 'params'),
  validate(sendSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const result = await mailSendService.send(
        id,
        req.body as z.infer<typeof sendSchema>,
        req.user!,
        req,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);
