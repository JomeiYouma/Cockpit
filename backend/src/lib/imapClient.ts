import { ImapFlow } from 'imapflow';
import type { ImapCredentials } from '../domain/emailAccount';

/**
 * Construit un client ImapFlow pour un compte. `tls: true` = SSL implicite
 * (port 993) ; `tls: false` = port 143 avec STARTTLS auto-négocié.
 */
export function makeImapClient(creds: ImapCredentials): ImapFlow {
  return new ImapFlow({
    host: creds.host,
    port: creds.port,
    secure: creds.tls,
    auth: { user: creds.user, pass: creds.password },
    logger: false,
    // Délai raisonnable pour ne pas bloquer une requête HTTP trop longtemps.
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });
}

/**
 * Teste une connexion IMAP : se connecte puis se déconnecte. Lève une erreur
 * lisible si les identifiants / le serveur sont invalides. Les erreurs
 * ImapFlow exposent souvent un `responseText` (le détail renvoyé par le
 * serveur — ex. "Invalid credentials" + lien Google) qu'on remonte au user.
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
      /* déjà déconnecté */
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
