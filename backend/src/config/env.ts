import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATABASE_URL: z.string().url(),

  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters long'),

  TOKEN_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/, 'TOKEN_ENCRYPTION_KEY must be 64 hex characters (32 bytes)'),

  // Google OAuth is only used for the integrations (Gmail, Calendar…),
  // no longer for user login: see /api/integrations/google/*.
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_REDIRECT_URI: z.string().url(),

  GMAIL_SENDER_EMAIL: z.string().email().optional(),

  // Brevo newsletter. BREVO_API_KEY is enough; the mailing list is
  // found/created automatically (or pinned with BREVO_LIST_ID).
  BREVO_API_KEY: z.string().optional(),
  BREVO_LIST_ID: z.coerce.number().int().positive().optional(),

  // Discord bot: if set, the bot connects at startup and captures messages
  // from the channels/DMs it is part of. "Message Content" intent required.
  // Note: a bot cannot read human-to-human DMs. For that, use
  // DISCORD_USER_TOKEN (self-bot, against the Discord ToS).
  DISCORD_BOT_TOKEN: z.string().optional(),

  // Discord self-bot: user token (taken from Discord's localStorage).
  // Captures personal DMs. ⚠️ Against the Discord ToS, risk of a ban.
  // If set, takes precedence over DISCORD_BOT_TOKEN.
  DISCORD_USER_TOKEN: z.string().optional(),

  // Notion integration (read-only). Token created on notion.so/my-integrations,
  // shared manually with the target database or root page.
  // - NOTION_DATABASE_ID: database mode (each database entry = one page).
  // - NOTION_ROOT_PAGE_ID: page-tree mode (sub-pages walked recursively).
  // If both are set, ROOT_PAGE_ID takes precedence.
  NOTION_TOKEN: z.string().optional(),
  NOTION_DATABASE_ID: z.string().optional(),
  NOTION_ROOT_PAGE_ID: z.string().optional(),

  // Password manager: URL of the local `bw serve` API
  // (Bitwarden CLI connected to the self-hosted Vaultwarden).
  BW_SERVE_URL: z.string().url().default('http://localhost:8087'),

  // WhatsApp (whatsapp-web.js): best-effort, opt-in. If true, the client
  // starts and a QR code is exposed to pair the phone.
  WHATSAPP_ENABLED: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v.toLowerCase() === 'true'),

  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5174'),

  // Bootstrap: if the users table is empty AND both variables are set,
  // the first admin is created automatically at startup.
  // Remove them from .env after the first login.
  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z
    .string()
    .min(12, 'ADMIN_BOOTSTRAP_PASSWORD must be at least 12 characters long')
    .optional(),
  ADMIN_BOOTSTRAP_NAME: z.string().optional(),

  ENABLE_JOBS: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),
  CRON_TZ: z.string().default('Europe/Paris'),

  // Automatic backup: if BACKUP_DIR is set, the `backupDb` job runs every
  // day at 3 a.m. and writes to that directory. Dumps older than
  // BACKUP_RETENTION_DAYS are deleted.
  BACKUP_DIR: z.string().optional(),
  BACKUP_RETENTION_DAYS: z.coerce.number().int().positive().default(30),

  // Storage directory for uploaded documents (relative to the backend cwd
  // or absolute). Created automatically at startup.
  UPLOAD_DIR: z.string().default('uploads'),
  // Maximum size of an uploaded document, in MB.
  UPLOAD_MAX_MB: z.coerce.number().int().positive().default(25),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
