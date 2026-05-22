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
 * lisible si les identifiants / le serveur sont invalides.
 */
export async function testImapConnection(creds: ImapCredentials): Promise<void> {
  const client = makeImapClient(creds);
  try {
    await client.connect();
  } finally {
    try {
      await client.logout();
    } catch {
      /* déjà déconnecté */
    }
  }
}
