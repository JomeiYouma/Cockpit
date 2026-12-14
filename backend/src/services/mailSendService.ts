import type { Request } from 'express';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { gmailService } from './gmailService';
import { smtpService } from './smtpService';
import { NotFoundError } from '../lib/errors';
import type { User } from '../domain/user';

export interface MailSendInput {
  to: string;
  cc?: string[];
  subject: string;
  body: string;
  bodyType?: 'text' | 'html';
  inReplyTo?: string;
  references?: string;
}

/**
 * Unified sending: routes to the Gmail API or SMTP depending on the
 * provider of the chosen sender account.
 */
export const mailSendService = {
  async send(
    idAccount: number,
    input: MailSendInput,
    actor: User,
    req: Request,
  ): Promise<{ messageId: string | null }> {
    const account = await emailAccountRepository.findOwned(idAccount, actor.idUser);
    if (!account) throw new NotFoundError('Compte mail expéditeur introuvable');

    if (account.provider === 'imap') {
      return smtpService.send(account, input);
    }

    // Gmail account: goes through the Gmail API (which also creates the interaction).
    const result = await gmailService.send(
      {
        to: input.to,
        cc: input.cc,
        subject: input.subject,
        body: input.body,
        bodyType: input.bodyType,
        idAccount,
      },
      actor,
      req,
    );
    return { messageId: result.messageId };
  },
};
