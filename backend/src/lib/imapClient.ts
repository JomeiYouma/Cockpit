import { ImapFlow } from 'imapflow';
import type { ImapCredentials } from '../domain/emailAccount';

/**
 * Builds an ImapFlow client for an account. `tls: true` = implicit TLS
 * (port 993); `tls: false` = port 143 with auto-negotiated STARTTLS.
 */
export function makeImapClient(creds: ImapCredentials): ImapFlow {
  return new ImapFlow({
    host: creds.host,
    port: creds.port,
    secure: creds.tls,
    auth: { user: creds.user, pass: creds.password },
    logger: false,
    // Reasonable timeout so an HTTP request is not blocked for too long.
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });
}

/**
 * Tests an IMAP connection: connects, then disconnects. Throws a readable
 * error if the credentials / server are invalid. ImapFlow errors often
 * carry a `responseText` (the server's detail, e.g. "Invalid credentials"
 * + a Google link) which is passed on to the user.
 */
export async function testImapConnection(creds: ImapCredentials): Promise<void> {
  const client = makeImapClient(creds);
  try {
    await client.connect();
  } catch (err) {
    throw enrichImapError(err);
  } finally {
    try {
      await client.logout();
    } catch {
      /* already disconnected */
    }
  }
}

interface ImapError {
  message?: string;
  code?: string;
  authenticationFailed?: boolean;
  responseText?: string;
  response?: string;
  serverResponseCode?: string;
}

function enrichImapError(err: unknown): Error {
  if (!err || typeof err !== 'object') {
    return err instanceof Error ? err : new Error('Erreur inconnue');
  }
  const e = err as ImapError;
  const parts: string[] = [];
  if (e.authenticationFailed) parts.push('authentification refusée');
  const detail = (e.responseText ?? e.response ?? '').trim();
  if (detail) parts.push(detail);
  if (e.serverResponseCode) parts.push(`[${e.serverResponseCode}]`);
  if (parts.length === 0 && e.message) parts.push(e.message);
  if (e.code && !parts.join(' ').includes(e.code)) parts.push(`(${e.code})`);
  return new Error(parts.join(' — ') || 'Erreur IMAP');
}
