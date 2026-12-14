# Cockpit: project record & technical specification

> Reference document. Describes the idea, scope, data model, technical choices and architecture of Cockpit, Youma's personal tool. Any structural change (schema, stack, integration) must be recorded here.

> **Pivot note**: this project is a fork of Atelier 21's internal CRM. The technical base (Express/Postgres/React) is kept and adapted to single-user personal use (extensible to multiple users later). See section 10 for the history.

---

## 1. Project idea

### Context
Freelance development work + personal needs scattered across third-party tools (Notion for tasks, Gmail for e-mail, the browser for passwords, local files for important documents…). Too much surface, no unified view.

### Goal
A **self-hosted personal hub**, reachable from any device with an e-mail/password login, that:

- Centralises my **contacts, organisations (clients/suppliers), projects, interactions and tasks** (freelance CRM side).
- Aggregates my **inboxes** (Gmail, Discord, and best-effort WhatsApp/LinkedIn) in a unified view.
- Acts as a **dashboard**: today's tasks, upcoming calendar events, latest messages, shortcuts to important documents.
- Centralises my **documents** (up-to-date CV, contracts, invoices, receipts).
- Integrates with my self-hosted **password manager** (Vaultwarden via `bw serve`).
- Stays **owned, lean and maintainable by one person**: no paid SaaS, no critical dependency on an external service.

### Non-goals
- Not a multi-tenant tool open to the public.
- Not a Notion / Obsidian replacement (long notes live elsewhere; Cockpit stores short notes linked to a contact/project/task).
- Not a heavy client project management tool (no Gantt, no time tracking).
- Not an MTA: Cockpit consumes the messaging APIs, it does not replace them.

---

## 2. Technical stack

| Layer | Choice | Notes |
|---|---|---|
| Backend | **Node.js + Express in TypeScript** | Classic REST API |
| Database | **PostgreSQL** | Native enums, citext for e-mails |
| Migrations | **node-pg-migrate** | TS migrations, explicit up/down |
| Authentication | **E-mail + password (argon2id)** | Single user at first, multi-user ready (`users` table kept) |
| Sessions | **express-session + connect-pg-simple** | Store in Postgres, httpOnly Secure SameSite=Lax cookies |
| Technical logging | **Pino** | Structured JSON, pretty-printed in dev |
| Business logging | **`audit_log`** table in the DB | Traceability of sensitive actions |
| Validation | **Zod** | Request schemas + env vars |
| Mail integration | **Gmail API (googleapis)** + **IMAP/SMTP** (imapflow, nodemailer) | Inbox + sending + drafts from templates |
| Calendar integration | **Google Calendar API** | Read-only sync into a local cache |
| External tasks integration | **Notion API** *(optional)* | Read-only sync of Notion pages (database or page tree) |
| Newsletter integration | **Brevo API** | Contact sync to a Brevo list (replaces the former Sendy integration) |
| Chat integration | **Discord bot / self-bot** | Reads personal DMs + channels |
| WhatsApp integration *(optional, fragile)* | `whatsapp-web.js` | Unofficial web session, enabled manually |
| LinkedIn integration | **Shortcut link only** | No proper public API, the web app is opened |
| Instagram integration | **Shortcut link only** | The Graph API requires a Pro account + an approved Meta app; unofficial libraries (instagram-private-api) get banned quickly. The web app is opened. |
| Password manager | **Self-hosted Vaultwarden** + `bw serve` CLI | Cockpit calls the local `bw serve` REST API to read/display. Master password unlocked per session. |
| Scheduler | **node-cron** | In-process jobs (inbox sync, reminders, etc.) |
| Frontend | **Vite + React + React Router + TanStack Query** | SPA |
| UI | **Tailwind** | Already in place |
| Hosting | **Self-hosted VPS** | Docker Compose, Caddy reverse proxy, Let's Encrypt HTTPS |

### Conventions
- **Database**: `snake_case` everywhere (`id_contact`, `nom_complet`, `date_creation`).
- **JS/TS code**: `camelCase` everywhere (`idContact`, `nomComplet`, `dateCreation`).
- **Mapping**: only in the `repositories/` layer. Everything that leaves a repository is already camelCase.

### Deliberately out of the stack
- No heavy ORM (no Prisma, no TypeORM, no Sequelize). Parameterised SQL directly through `pg`.
- No Baserow, no n8n, no Zapier.
- No Redis as long as in-process node-cron jobs are enough.
- No OAuth for user login (plain username/password auth, Cockpit is not exposed to a wide audience). Google OAuth is used **only** for the server-side Gmail/Calendar integrations.

---

## 3. Target data model

Inherits the Atelier 21 CRM schema with these main transformations:

### Tables kept (personal freelance CRM core)
| Table | Role |
|---|---|
| `users` | User accounts (single user at first). E-mail + password auth (argon2id). |
| `contacts` | People: clients, prospects, suppliers, personal contacts. |
| `organisations` | Organisations: client companies, agencies, suppliers, etc. |
| `projets` | Free list of projects (freelance or personal). **No pre-filled seed any more.** |
| `contacts_projets` | M:N contacts ↔ projects link with a role. |
| `organisations_projets` | M:N organisations ↔ projects link with a relationship type. |
| `interactions` | History of every exchange (e-mail, call, video call, event, message…). |
| `evenements` | Events (trade fairs, meetups, conferences, meetings). |
| `templates_emails` | Library of template e-mails with dynamic variables. |
| `audit_log` | Traceability of sensitive actions (who, when, what). |

### Renamed / reworked tables
| Before | After | Change |
|---|---|---|
| `actions` | **`taches`** | Merges the "dated follow-up" and "free Notion-like task" concepts. Added fields: markdown `description`, checklist, `parent_tache` (subtasks), optional `date_echeance`, recurrence. |

### Removed tables
| Table | Reason |
|---|---|
| `evenements_equipe` | Single user at first, no longer relevant. |
| `mailing_segments`, `contacts_mailing` | Sendy dropped. Newsletter through Brevo, with a simpler schema. |

### New tables (introduced since)
| Table | Role |
|---|---|
| `documents` | Important files (CV, contracts, invoices, receipts). Stored on the local disk (`UPLOAD_DIR`). |
| `notes` | Free polymorphic notes, attachable to a contact / organisation / project / task. |
| `evenements_externes` | Cache of the events synced from Google Calendar (fast reads without an API call on every load). |
| `email_accounts`, `email_threads`, `email_messages` | Multi-account inbox (Gmail API and IMAP). OAuth tokens and IMAP passwords are stored AES-256-GCM encrypted in `email_accounts`. |
| `discord_messages`, `whatsapp_chats`, `whatsapp_messages` | Messages captured from Discord and WhatsApp for the unified inbox. |
| `notion_pages` | Cache of the synced Notion pages. |
| `notifications` | In-app notifications (daily digest, end of initial sync…). |
| `evenement_contact`, `evenement_organisations` | Contacts and organisations linked to an event. |

The original plan had a single cross-channel `messages` table and a separate `oauth_tokens` table; the implementation uses one table per channel and keeps the tokens on `email_accounts` instead.

### Enums made generic
- `role_contact_projet` → `client`, `prospect`, `prestataire`, `collaborateur`, `contact`, `autre`
- `type_organisation` → `entreprise`, `agence`, `freelance`, `asso`, `collectivite`, `equipe_gaming`, `autre`
- `statut_contact` → simplified (4-5 values: `actif`, `inactif`, `a_qualifier`, `archive`)
- `niveau_relation` → kept (`froid`, `tiede`, `chaud`, `strategique`)
- `type_interaction`, `canal_interaction` → kept, `chat` added (Discord/WhatsApp/LinkedIn)
- New: `categorie_contact` (pro/ami/famille/gaming/autre), `type_tache`, `statut_tache`, `priorite`, and for the inbox `email_provider`, `email_sphere`, `email_categorie`

### Template dynamic variables
`{{prenom}}`, `{{nom}}`, `{{organisation}}`, `{{projet}}`, `{{evenement}}`, `{{lien_dossier}}`, `{{signature}}`

---

## 4. External integrations

### Authentication: local
E-mail + argon2id-hashed password. No user-side SSO. Bootstrap: the `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` env vars create the first account at startup if the `users` table is empty.

### Gmail (server-side OAuth2) and IMAP/SMTP
- Several mail accounts per user: Gmail through the API, any other provider through IMAP (reading) + SMTP (sending).
- Reads recent messages (inbox + spam), background sync every 2 minutes.
- Sends personalised e-mails from a personal address.
- Creates Gmail drafts from a template + contact data.
- Every send through Gmail automatically creates a row in `interactions`.
- OAuth tokens and IMAP passwords are AES-256-GCM encrypted in `email_accounts`.

### Google Calendar (OAuth2)
- Read-only sync of events (1 month back → 6 months ahead) into the `evenements_externes` cache, every 5 minutes and right after an account is connected.
- *(Not implemented)* creating Google events from Cockpit.

### Notion (official API, optional)
- Read-only sync of Notion pages, from a database or from a root page walked recursively.
- Keeps Notion as the canonical source for some uses while showing everything in Cockpit.

### Discord (bot or self-bot)
- Reads personal DMs + configured channels.
- Stored in `discord_messages` for the unified view.
- The self-bot goes against the official ToS → strictly personal use, at one's own risk.

### WhatsApp (best-effort, fragile)
- Through `whatsapp-web.js` (unofficial library driving a web session).
- Enabled manually; the QR code may need to be scanned again from time to time.

### LinkedIn (link only)
- No proper public messaging API. Cockpit shows a shortcut link to the web app.

### Instagram (link only)
- The official Graph API is reserved for Pro/Business accounts + an approved Meta app + a public webhook. Unofficial libraries (`instagram-private-api`) get banned quickly. Cockpit shows a shortcut link to the web app.

### Brevo (newsletter, optional)
- Syncs the contacts who gave mailing consent to a Brevo list through its API (Newsletter page).

### Vaultwarden + Bitwarden CLI (`bw serve`)
- Vaultwarden self-hosted next to Cockpit (separate service).
- The `bw` CLI runs as `bw serve` on the server and exposes a local REST API (port `8087` by default, not publicly exposed).
- Cockpit calls this API to read the vault.
- The user unlocks the vault with the master password from the Cockpit UI (the password goes through the Cockpit backend to be relayed to `bw unlock`; accepted as a trade-off for simplicity, see section 7).

---

## 5. Backend architecture

Strict 3-layer model (unchanged):

```
HTTP request
    ↓
Route (Express)        — parsing, Zod validation, response formatting
    ↓
Service                — business logic, transactions, orchestration
    ↓
Repository             — parameterised SQL, snake↔camel mapping
    ↓
PostgreSQL
```

- No business logic in the routes.
- No SQL outside the repositories.
- The jobs (`src/jobs/`) call the **same services** as the routes: no duplication.
- Centralised error handling through `lib/errors.ts` (`AppError` hierarchy) and `middleware/errorHandler.ts`.
- Audit log written explicitly in the services at sensitive points.

### Auth flow (e-mail + password)
1. `POST /api/auth/login` → argon2 check + session creation.
2. `POST /api/auth/logout` → session destruction.
3. `GET /api/auth/me` → current user.
4. `POST /api/auth/change-password` → change with a check of the old password.

### Middleware
- `authRequired` (401 without a session)
- `requireRole('admin')` (403 if the role is insufficient, useful if multi-user one day)
- `requireWriteAccess` (403 on writes for the read-only `lecteur` role)
- `validate(schema)` (400 if Zod fails)
- `errorHandler` (catch-all, log + clean JSON)
- `requestLogger` (Pino + request id)
- Rate limiting on the auth routes (`express-rate-limit`, configured in `app.ts`)

---

## 6. Features

### Full CRUD
On every table, with soft delete (`actif = false`) rather than a physical `DELETE`.

### Home dashboard
Widgets: today's tasks, upcoming calendar events, latest messages received, monthly calendar, KPIs.

### Business views
- Active contacts (default)
- Tasks to do / overdue / done today
- Recent interactions
- Contacts without follow-up for 6 months
- Per-project views (contacts, organisations, interactions, tasks, templates)

### Contact/organisation deduplication
- Before creating a contact: match on e-mail (case-insensitive) OR (name + organisation).
- Before creating an organisation: match on normalised name OR website.
- On a match, the UI offers: use the existing one / merge / force creation.

### Automated jobs
1. **Inbox sync** (Gmail + IMAP, every 2 minutes).
2. **Google Calendar sync** (every 5 minutes): refreshes `evenements_externes`.
3. **Discord**: persistent websocket, messages stored in `discord_messages`.
4. **WhatsApp sync** of the followed chats (every 10 minutes).
5. **Notion sync** (every 15 minutes).
6. **Task generation from interactions**: if `interactions.suite_a_donner` is not empty AND `tache_generee = false` → creates a `tache` (done synchronously, the job is a safety net).
7. **Daily digest** (every morning): in-app summary notification.
8. **Overdue tasks alert** (Monday morning): summary e-mail.
9. **Database backup** (every night, if `BACKUP_DIR` is set).

---

## 7. Security

- **httpOnly + Secure + SameSite=Lax sessions**, stored in Postgres.
- **CSRF**: protection through SameSite=Lax cookies and a CORS policy restricted to `FRONTEND_ORIGIN` (no dedicated origin-check middleware).
- **Helmet** enabled, with a strict CSP.
- **Rate limiting** on the `/api/auth/*` routes (login, change-password).
- **User passwords**: argon2id hash (OWASP recommended parameters).
- **Secrets** validated at startup through Zod (`env.ts`). Fails immediately if a critical env var is missing.
- **Integration tokens and passwords (Gmail OAuth, IMAP)** AES-256-GCM encrypted in the DB, key from `TOKEN_ENCRYPTION_KEY`.
- **Vaultwarden**: Cockpit sees the master password at unlock time. Accepted trade-off: if the Cockpit server is compromised, so is the vault during active sessions. Mitigation: short auto-lock on the Cockpit side (not implemented yet), access logs, and the official Bitwarden app can still be used in parallel for sensitive operations.
- **Audit log**: records every sensitive action with actor, IP, user agent, payload (diff).
- **HTTPS mandatory in production** through the Caddy reverse proxy with automatic Let's Encrypt renewal.
- **Backups**: daily pg_dump job with a 30-day rotation (`BACKUP_RETENTION_DAYS`). The uploaded documents volume is not part of this dump.

---

## 8. Implementation roadmap

### Phase A: scoping & rebrand
- [x] Rewrite PROJET.md / README.md for the new scope
- [x] Rename docker-compose (container + DB → `cockpit`)
- [x] Rename the npm packages (`backend`, `frontend`)
- [ ] *(manual)* Update the personal `backend/.env` to point to the new DB

### Phase B: username/password auth
- [x] Migration `1747700500000_user_password.ts`: `mot_de_passe_hash` column added on `users` (`google_sub` kept for the integrations); later folded into the single init migration of phase C
- [x] Replace the `/api/auth/google*` routes with `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/change-password`
- [x] Bootstrap: first user created automatically at startup from `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` / `ADMIN_BOOTSTRAP_NAME`
- [x] Google OAuth moved to `/api/integrations/google/{connect,callback}` (auth required); account status and disconnection later moved to `/api/email-accounts`
- [x] Remove `ALLOWED_EMAIL_DOMAINS`
- [x] Frontend: username/password login page instead of the Google SSO button, `useLogin` / `useChangePassword` hooks

### Phase C: DB schema rework
- [x] Full reset: the 6 inherited migrations removed + a new single migration `1747800000000_init_cockpit.ts`
- [x] Generic multi-domain enums: `role_contact_projet`, `type_organisation`, simplified `statut_contact`, new `categorie_contact` (pro/ami/famille/gaming/autre)
- [x] `actions` → `taches`: Notion-like with a markdown `description` + `parent_tache` (subtasks), refocused `type_tache`/`statut_tache` enums
- [x] Dropped: `evenements_equipe`, `mailing_segments`, `contacts_mailing`, `entity_schemas`, `custom_fields`, custom_data on every entity, Atelier 21 public form
- [x] `interactions.action_generee` → `tache_generee`, `evenements.objectif_atelier21` → `objectif`
- [x] Adapt the backend domains / repositories / services / schemas / routes / jobs / scheduler
- [x] Refocused views: `taches-cette-semaine` / `taches-en-retard` / `par-categorie/:categorie`
- [x] Later migrations: `documents`, `notes`, `evenements_externes`, per-channel message tables (instead of `oauth_tokens` and `messages`, see §3)

### Phase D: frontend rewire
- [x] Clear out the Atelier 21-specific pages (dashboard, press/funders business views)
- [x] Rebuild a personal dashboard (widgets)
- [x] Pages: Tasks (Notion-like), Documents, Notes, unified Inbox
- [x] Visual rebrand (title, favicon, light logo)

### Phase E: integrations
- [x] E1: Gmail inbox sync (+ IMAP accounts)
- [x] E2: Google Calendar sync (local cache)
- [x] E3: Notion API (read-only pages)
- [x] E4: Discord bot / self-bot (DMs + channels)
- [x] E5: Vaultwarden via `bw serve` (unlock + read)
- [x] E6: WhatsApp via `whatsapp-web.js` (optional)
- [x] E7: Brevo (newsletter)

### Phase F: deployment & operations
- [x] Production Docker Compose (Postgres + backend + Caddy; Vaultwarden / `bw serve` run separately on the host)
- [x] Domain + Let's Encrypt HTTPS
- [x] pg_dump backup job + rotation
- [x] Monitoring: Pino logs + `/api/health` endpoint
- [x] Deployment documentation ([DEPLOIEMENT.md](./DEPLOIEMENT.md))

---

## 9. Open questions

- [ ] Document storage: VPS local disk vs S3-compatible (self-hosted MinIO, or an external Backblaze B2 bucket).
- [ ] Discord: official bot (clean, but only sees the servers it is invited to) vs self-bot (sees all your DMs, against the ToS). Both modes exist in the code.
- [ ] Vaultwarden: auto-lock after how long without activity? (15 min? 1 h?)
- [ ] Backups: simple pg_dump cron vs a dedicated tool (barman, pgbackrest); off-site backup (Backblaze B2?).
- [x] Reverse proxy: Caddy (simple config, automatic HTTPS) chosen over Traefik.
- [ ] Mobile notifications for overdue task reminders / new messages: PWA push, e-mail, ntfy.sh?
- [ ] Strict single user, or multi-user ready for occasional guests (e.g. an accountant viewing the documents)?

---

## 10. Decision history

| Date | Decision | Reason |
|---|---|---|
| 2026-05-20 | TS/Express/Postgres/node-pg-migrate stack chosen *(inherited from Atelier 21)* | Long-term maintainability |
| 2026-05-20 | Pino + `audit_log` table | Separates technical logging from business traceability |
| 2026-05-20 | TanStack Query on the frontend | Declarative cache/fetch for a data-heavy app |
| 2026-05-20 | `snake_case` DB / `camelCase` JS | Idiomatic on both sides, mapping in the repositories |
| 2026-05-21 | Gmail sending on behalf of each user, refresh token AES-256-GCM encrypted | Transparency for the recipient + security |
| 2026-05-21 | **Project pivot: Atelier 21 CRM → Cockpit (personal freelance tool)** | Personal scope, self-hosted and multi-device, CRM technical base reused |
| 2026-05-21 | E-mail + password auth (argon2id) instead of Google SSO | Multi-device without depending on a Google account; Google OAuth kept only for the integrations |
| 2026-05-21 | Sendy dropped, Brevo planned as a replacement | Sendy too heavy for personal use (dedicated VPS + SES), Brevo has a free tier |
| 2026-05-21 | `actions` merged with Notion-like tasks into a `taches` table | One flexible concept (title/markdown description/checkbox/optional due date) |
| 2026-05-21 | Self-hosted Vaultwarden + integration through the `bw serve` CLI | Proven security, deep integration in Cockpit, accepted trade-off on the master password |
| 2026-05-21 | LinkedIn = shortcut link only, WhatsApp = best-effort through an unofficial library | No proper public API, not worth over-investing |
