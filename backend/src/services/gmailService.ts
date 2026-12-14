import type { Request } from 'express';
import { google } from 'googleapis';
import { getOAuth2ClientForAccount } from '../lib/gmailClient';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { interactionRepository } from '../repositories/interactionRepository';
import { contactRepository } from '../repositories/contactRepository';
import { templateEmailService } from './templateEmailService';
import { auditService } from './auditService';
import { ValidationError, NotFoundError } from '../lib/errors';
import type { User } from '../domain/user';
import type { EmailAccount } from '../domain/emailAccount';
import type { Interaction } from '../domain/interaction';

interface SendInput {
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  bodyType?: 'text' | 'html';
  /** Sender Gmail account. If missing: the user's main Gmail account. */
  idAccount?: number;
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  templateEmailUtilise?: number;
}

/**
 * Resolves the sender Gmail account: the requested one (checked to belong to
 * the user) or, failing that, the main Gmail account.
 */
async function resolveSenderAccount(
  input: SendInput,
  actor: User,
): Promise<EmailAccount> {
  if (input.idAccount !== undefined) {
    const acc = await emailAccountRepository.findOwned(input.idAccount, actor.idUser);
    if (!acc) throw new NotFoundError('Compte mail expéditeur introuvable');
    if (acc.provider !== 'gmail') {
      throw new ValidationError('Le compte expéditeur doit être un compte Gmail.');
    }
    return acc;
  }
  const primary = await emailAccountRepository.findPrimaryGmail(actor.idUser);
  if (!primary) {
    throw new ValidationError(
      'Aucun compte Gmail connecté. Connecte-en un dans Paramètres → Comptes mail.',
    );
  }
  return primary;
}

interface SendFromTemplateInput {
  contactId: number;
  projetId?: number;
  evenementId?: number;
  to?: string;
  cc?: string[];
  bcc?: string[];
  lienDossier?: string;
  signature?: string;
  overrides?: Record<string, string>;
  bodyType?: 'text' | 'html';
}

interface GmailResult {
  messageId: string | null;
  threadId: string | null;
  interaction: Interaction;
}

/**
 * Strips CR/LF (and tab) from a header value to prevent injecting extra
 * headers (`Subject: foo\r\nBcc: attacker@evil`).
 */
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim();
}

/** Encodes a subject so that non-ASCII characters (accents, etc.) survive. */
function encodeRFC2047(subject: string): string {
  if (/^[\x20-\x7E]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`;
}

function buildRawMessage(opts: {
  from: string;
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  bodyType: 'text' | 'html';
}): string {
  const from = sanitizeHeaderValue(opts.from);
  const to = sanitizeHeaderValue(opts.to);
  const cc = opts.cc?.map(sanitizeHeaderValue).filter(Boolean);
  const bcc = opts.bcc?.map(sanitizeHeaderValue).filter(Boolean);
  const subject = sanitizeHeaderValue(opts.subject);

  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    cc?.length ? `Cc: ${cc.join(', ')}` : '',
    bcc?.length ? `Bcc: ${bcc.join(', ')}` : '',
    `Subject: ${encodeRFC2047(subject)}`,
    'MIME-Version: 1.0',
    opts.bodyType === 'html'
      ? 'Content-Type: text/html; charset=UTF-8'
      : 'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
  ]
    .filter(Boolean)
    .join('\r\n');
  const raw = `${headers}\r\n\r\n${opts.body}`;
  return Buffer.from(raw, 'utf-8').toString('base64url');
}

async function logAudit(
  actor: User,
  req: Request | undefined,
  action: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await auditService.log({
    type: action,
    actorUserId: actor.idUser,
    payload,
    req,
  });
}

export const gmailService = {
  /** Direct send (the content is already rendered by the caller). */
  async send(input: SendInput, actor: User, req?: Request): Promise<GmailResult> {
    const account = await resolveSenderAccount(input, actor);
    const auth = await getOAuth2ClientForAccount(account.idAccount);
    const gmail = google.gmail({ version: 'v1', auth });

    const raw = buildRawMessage({
      from: account.email,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject: input.subject,
      body: input.body,
      bodyType: input.bodyType ?? 'text',
    });

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw },
    });

    const interaction = await interactionRepository.insert({
      dateInteraction: new Date().toISOString(),
      typeInteraction: 'mail_envoye',
      canal: 'email',
      contactPrincipal: input.contactPrincipal,
      organisationPrincipale: input.organisationPrincipale,
      projetPrincipal: input.projetPrincipal,
      titreInteraction: input.subject,
      resume: input.body.slice(0, 4000),
      responsableInterne: actor.idUser,
      origineEmail: input.templateEmailUtilise ? 'gmail_automatise' : 'gmail_manuel',
      emailMessageId: response.data.id ?? undefined,
      templateEmailUtilise: input.templateEmailUtilise,
    });

    await logAudit(actor, req, 'gmail.send', {
      messageId: response.data.id,
      threadId: response.data.threadId,
      to: input.to,
      subject: input.subject,
      interactionId: interaction.idInteraction,
    });

    return {
      messageId: response.data.id ?? null,
      threadId: response.data.threadId ?? null,
      interaction,
    };
  },

  /** Creates a Gmail draft (the user sends it manually). */
  async draft(input: SendInput, actor: User, req?: Request): Promise<GmailResult> {
    const account = await resolveSenderAccount(input, actor);
    const auth = await getOAuth2ClientForAccount(account.idAccount);
    const gmail = google.gmail({ version: 'v1', auth });

    const raw = buildRawMessage({
      from: account.email,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject: input.subject,
      body: input.body,
      bodyType: input.bodyType ?? 'text',
    });

    const response = await gmail.users.drafts.create({
      userId: 'me',
      requestBody: { message: { raw } },
    });

    const interaction = await interactionRepository.insert({
      dateInteraction: new Date().toISOString(),
      typeInteraction: 'mail_envoye',
      canal: 'email',
      contactPrincipal: input.contactPrincipal,
      organisationPrincipale: input.organisationPrincipale,
      projetPrincipal: input.projetPrincipal,
      titreInteraction: `[BROUILLON] ${input.subject}`,
      resume: input.body.slice(0, 4000),
      responsableInterne: actor.idUser,
      origineEmail: 'gmail_manuel',
      emailMessageId: response.data.message?.id ?? undefined,
      templateEmailUtilise: input.templateEmailUtilise,
    });

    await logAudit(actor, req, 'gmail.draft', {
      draftId: response.data.id,
      messageId: response.data.message?.id,
      to: input.to,
      subject: input.subject,
      interactionId: interaction.idInteraction,
    });

    return {
      messageId: response.data.message?.id ?? null,
      threadId: response.data.message?.threadId ?? null,
      interaction,
    };
  },

  /**
   * Combo: renders a template with a contact's real data, sends it via Gmail
   * and creates the matching interaction.
   */
  async sendFromTemplate(
    templateId: number,
    input: SendFromTemplateInput,
    actor: User,
    req: Request,
    mode: 'send' | 'draft' = 'send',
  ): Promise<GmailResult & { rendered: { objet: string; corps: string } }> {
    const contact = await contactRepository.findById(input.contactId);
    if (!contact) throw new NotFoundError('Contact introuvable');

    const to = input.to ?? contact.emailPrincipal;
    if (!to) {
      throw new ValidationError(
        "Aucune adresse destinataire : le contact n'a pas d'email_principal et `to` n'est pas fourni",
      );
    }

    const rendered = await templateEmailService.render(templateId, {
      contactId: input.contactId,
      projetId: input.projetId,
      evenementId: input.evenementId,
      lienDossier: input.lienDossier,
      signature: input.signature,
      overrides: input.overrides,
    });

    const sendInput: SendInput = {
      to,
      cc: input.cc,
      bcc: input.bcc,
      subject: rendered.objetEmail,
      body: rendered.corpsEmail,
      bodyType: input.bodyType ?? 'text',
      contactPrincipal: input.contactId,
      organisationPrincipale: contact.organisationPrincipale ?? undefined,
      projetPrincipal: input.projetId ?? undefined,
      templateEmailUtilise: templateId,
    };

    const result =
      mode === 'send'
        ? await this.send(sendInput, actor, req)
        : await this.draft(sendInput, actor, req);

    return {
      ...result,
      rendered: { objet: rendered.objetEmail, corps: rendered.corpsEmail },
    };
  },
};
