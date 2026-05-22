import nodemailer from 'nodemailer';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { ValidationError } from '../lib/errors';
import type { EmailAccount } from '../domain/emailAccount';

export interface SmtpSendInput {
  to: string;
  cc?: string[];
  subject: string;
  body: string;
  bodyType?: 'text' | 'html';
  inReplyTo?: string;
  references?: string;
}

/**
 * Envoi d'emails via SMTP pour les comptes IMAP. Réutilise les identifiants
 * IMAP (user/password) du compte.
 */
export const smtpService = {
  async send(
    account: EmailAccount,
    input: SmtpSendInput,
  ): Promise<{ messageId: string | null }> {
    const creds = await emailAccountRepository.getSmtpCredentials(account.idAccount);
    if (!creds) {
      throw new ValidationError(
        'Aucune configuration SMTP pour ce compte. Renseigne le serveur SMTP.',
      );
    }

    const transport = nodemailer.createTransport({
      host: creds.host,
      port: creds.port,
      secure: creds.secure,
      auth: { user: creds.user, pass: creds.password },
    });

    const info = await transport.sendMail({
      from: account.displayName
        ? `${account.displayName} <${account.email}>`
        : account.email,
      to: input.to,
      cc: input.cc,
      subject: input.subject,
      ...(input.bodyType === 'html' ? { html: input.body } : { text: input.body }),
      ...(input.inReplyTo ? { inReplyTo: input.inReplyTo } : {}),
      ...(input.references ? { references: input.references } : {}),
    });

    return { messageId: info.messageId ?? null };
  },
};
