import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATABASE_URL: z.string().url(),

  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET doit faire au moins 32 caractères'),

  TOKEN_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/, 'TOKEN_ENCRYPTION_KEY doit être 64 caractères hex (32 octets)'),

  // Google OAuth utilisé uniquement pour les intégrations (Gmail, Calendar…),
  // plus pour le login utilisateur — voir /api/integrations/google/*.
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_REDIRECT_URI: z.string().url(),

  GMAIL_SENDER_EMAIL: z.string().email().optional(),

  // Newsletter Brevo. BREVO_API_KEY suffit ; la liste de diffusion est
  // trouvée/créée automatiquement (ou fixée via BREVO_LIST_ID).
  BREVO_API_KEY: z.string().optional(),
  BREVO_LIST_ID: z.coerce.number().int().positive().optional(),

  // Bot Discord : si défini, le bot se connecte au démarrage et capture les
  // messages des salons/DM où il est présent. Intent "Message Content" requis.
  // NB : un bot ne lit pas les DMs humain↔humain. Pour ça, utiliser
  // DISCORD_USER_TOKEN (self-bot, contre TOS Discord).
  DISCORD_BOT_TOKEN: z.string().optional(),

  // Discord self-bot : token utilisateur (extrait du localStorage Discord).
  // Permet de capter les DMs perso. ⚠️ Contre TOS Discord, risque de ban.
  // Si défini, prend la priorité sur DISCORD_BOT_TOKEN.
  DISCORD_USER_TOKEN: z.string().optional(),

  // Intégration Notion (read-only). Token créé sur notion.so/my-integrations,
  // partagé manuellement avec la DB ou la page racine visée.
  // - NOTION_DATABASE_ID : mode DB (chaque entrée de la DB = une page).
  // - NOTION_ROOT_PAGE_ID : mode page-hiérarchie (sous-pages walked récursivement).
  // Si les deux sont définis, ROOT_PAGE_ID prend la priorité.
  NOTION_TOKEN: z.string().optional(),
  NOTION_DATABASE_ID: z.string().optional(),
  NOTION_ROOT_PAGE_ID: z.string().optional(),

  // Gestionnaire de mots de passe : URL de l'API locale `bw serve`
  // (Bitwarden CLI connecté au Vaultwarden auto-hébergé).
  BW_SERVE_URL: z.string().url().default('http://localhost:8087'),

  // WhatsApp (whatsapp-web.js) : best-effort, opt-in. Si true, le client
  // démarre et un QR est exposé pour appairer le téléphone.
  WHATSAPP_ENABLED: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v.toLowerCase() === 'true'),

  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5174'),

  // Bootstrap : si la table users est vide ET que ces deux variables sont
  // définies, le premier admin est créé automatiquement au démarrage.
  // Après le premier login, tu peux les retirer du .env.
  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z
    .string()
    .min(12, 'ADMIN_BOOTSTRAP_PASSWORD doit faire au moins 12 caractères')
    .optional(),
  ADMIN_BOOTSTRAP_NAME: z.string().optional(),

  ENABLE_JOBS: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),
  CRON_TZ: z.string().default('Europe/Paris'),

  // Backup automatique : si BACKUP_DIR est défini, le job `backupDb` tourne tous
  // les jours à 3h et écrit dans ce répertoire. Les dumps plus vieux que
  // BACKUP_RETENTION_DAYS sont supprimés.
  BACKUP_DIR: z.string().optional(),
  BACKUP_RETENTION_DAYS: z.coerce.number().int().positive().default(30),

  // Répertoire de stockage des documents uploadés (relatif au cwd backend
  // ou absolu). Créé automatiquement au démarrage.
  UPLOAD_DIR: z.string().default('uploads'),
  // Taille max d'un document uploadé, en Mo.
  UPLOAD_MAX_MB: z.coerce.number().int().positive().default(25),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Configuration invalide:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
