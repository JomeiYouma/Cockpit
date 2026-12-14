_2026-05-25 (facts updated 2026-12-14)_

# Cockpit project state

> Snapshot of the code at a given time, compared with the spec in [PROJET.md](PROJET.md). Updated occasionally, not a living plan: for future decisions, see PROJET.md §8 (roadmap) and §9 (open questions). The audit below dates from 2026-05-25; items fixed since then are marked as such.

## 1. Overview

Cockpit runs **in production on a VPS** (production compose: [docker-compose.prod.yml](docker-compose.prod.yml) + Caddy). The pivot from the Atelier 21 CRM to a personal freelance tool (2026-05-21) is complete: username/password auth, refocused DB schema, personal dashboards, multi-account integrations.

**Actual stack** identical to PROJET.md §2 (TS/Express/Postgres 16/Vite/React 18/TanStack Query/Tailwind/node-cron/Pino). 17 migrations, SPA + REST API monolith with session cookies.

## 2. Progress by phase (vs roadmap PROJET.md §8)

| Phase | Status | Notes |
|---|---|---|
| A. Scoping & rebrand | ✅ Done | Docker, packages, README and PROJET.md up to date. |
| B. Username/password auth | ✅ Done | argon2id, bootstrap, change-password, /api/integrations/google/* moved. |
| C. DB schema rework | ✅ Done | Single init `1747800000000_init_cockpit.ts`, then 16 incremental migrations. |
| D. Frontend rewire | ✅ Done | Personal dashboard, Tasks/Notes/Documents/unified Inbox pages wired. |
| E. Integrations | ✅ Done | Gmail ✅ (+ IMAP), Calendar ✅ (local cache since the `evenements_externes` migration), Notion ✅, Discord ✅ (bot + self-bot), Vault ✅, WhatsApp ✅, Brevo ✅. |
| F. Deployment | ✅ Done | Production compose + Caddy + backup job (`backupDb` cron). Doc in [DEPLOIEMENT.md](DEPLOIEMENT.md). |

## 3. DB schema in place

**17 migrations**, in chronological order:

```
init_cockpit                       ← contacts, organisations, projets, taches, interactions, evenements, templates_emails, audit_log, users
contact_souscat_tache_checklist
drop_proprietaire_interne
evenement_contact
gmail_inbox                        ← email_threads, email_messages
email_multi_comptes                ← email_accounts
documents
notifications
email_smtp
tache_recurrence
discord_messages
whatsapp_messages
notes
notion_pages
whatsapp_chats
evenements_externes                ← Google Calendar cache
evenements_heure_et_organisations  ← timed events, video link, evenement_organisations
```

**Columns present but under-used** (from the functional audit of 25/05, with their current status):
- `interactions.documents_envoyes`: now editable in the interaction form.
- `contacts.consentement_mailing` / `date_consentement` / `origine_consentement`: editable in the contact form; date and origin are auto-stamped when consent is given.
- `contacts.dernier_contact_date`: now updated by the interaction side effects. `prochaine_action_date` is still only set by hand.
- `evenements.nombre_contacts_generes`: now recounted on every contact attach/detach.
- `templates_emails.signature_type` / `piece_jointe_reference`: now in the template form.
- `taches.parent_tache`: still no UI for subtasks.
- `interactions.origine_email`: now set when sending through Gmail and when an interaction is logged from an inbox e-mail (`InteractionFromMailModal`).

## 4. Active cron jobs

All in `backend/src/jobs/scheduler.ts` (only when `ENABLE_JOBS=true`):

| Job | Cron | Role |
|---|---|---|
| `genererTaches` | `*/5 * * * *` | Safety net for the synchronous creation done by interactionService (formerly every minute, reduced after the audit). |
| `syncInboxes` | `*/2 * * * *` | Gmail + IMAP. |
| `syncNotion` | `*/15 * * * *` | Read-only sync of Notion pages. |
| `syncWhatsapp` | `*/10 * * * *` | Sync of the followed chats. |
| `syncGoogleCalendar` | `*/5 * * * *` | Refreshes the `evenements_externes` cache. |
| `digestQuotidien` | `0 7 * * *` | Morning summary notification. |
| `alerteRetard` | `0 8 * * 1` | Overdue tasks summary e-mail (Monday). |
| `backupDb` | `0 3 * * *` | `pg_dump` with rotation. |

## 5. Code quality

Measurements on the whole repo (audit of 25/05, current value in brackets when it changed):

| Indicator | Value |
|---|---|
| Files > 400 lines | 8 (still 8, no longer including `InboxPage`) |
| Real `any` | 0 |
| `as unknown as` | ~85, mostly in the routes (2 since the `parsed()` helper) |
| `console.*` (back + front) | 0 (apart from the invalid-configuration message in `env.ts`) |
| Backend `logger.*` | 75 (Pino everywhere) |
| `throw new Error(...)` instead of `AppError` in the repositories | 22 (0, replaced with `InternalError`) |
| TODO / FIXME / HACK | 0 |
| Repositories duplicating the UPDATE `fieldMap` loop | 12 (0, shared `dynamicUpdate` helper in `db/client.ts`) |
| Files with SQL outside `repositories/` | 6 (4: `auditService`, `routes/adminDb`, `jobs/digestQuotidien`, `jobs/syncInboxes`) |

**Overall verdict**: solid. 3-tier layering (route → service → repository) respected at ~95 %, near-perfect type safety, consistent logging, correct auth security (argon2id OWASP 2024, rate limiting, Helmet CSP, Zod-validated secrets).

## 6. Identified debt (by priority)

🔴 **Critical** (both fixed since)
- `services/interactionAutoLinkService.ts` broke the "all SQL in a repository" rule with raw `INSERT INTO taches` and `UPDATE contacts/interactions`. Fixed: it now goes through the repositories with an optional transaction client.
- `routes/search.ts`: 7 direct SELECTs outside a repository. Fixed: moved to `searchRepository`.

🟡 **Improvements**
- ~~22× `throw new Error(...)` in the repositories should be `InternalError`.~~ Done.
- ~~12 repositories duplicate the UPDATE `fieldMap` pattern (~350 copied lines).~~ Done (`dynamicUpdate`).
- ~~~70 `as unknown as` in the routes, a symptom of a `validate()` middleware that does not propagate the Zod type.~~ Done (`parsed()` helper).
- 4 nearly identical pickers (`ContactPicker/OrganisationPicker/ProjetPicker/TachePicker`) → a generic component is possible. Still open.
- Oversized pages: `NotesPage` (563 l.), `CalendrierPage` (548), `VuesPage` (500), `ComptesPage` (479). `InboxPage` was split (1067 → 333 l.).
- ~~Latent N+1: `gmailInboxService.syncAccount` (contact resolution by e-mail in a loop), `alerteTachesRetard` (`userRepository.findById` in a loop).~~ Done (batch lookups).

🟢 **Strengths**
- Clean `AppError` hierarchy + `errorHandler` + `mapPgError`.
- Pino logging everywhere in the backend.
- Systematic Zod validation on env + routes.
- No SQL injection found (interpolations = constant identifiers or `$N` parameters).
- Clean React hooks, TanStack queries with `placeholderData` / `staleTime` in the right places.

## 7. Known UX slowness

| Symptom | Cause | Status |
|---|---|---|
| Blank calendar for 2-5 s | Live Google Calendar call on every load | Fixed: the calendar reads the `evenements_externes` cache, refreshed by the `syncGoogleCalendar` job. The grid also renders immediately with a sync indicator. |
| Same on the dashboard | Same (calendarApi + Gmail) | Mitigated: Cockpit KPIs immediate, Google/Gmail KPIs added as they arrive with a `…`. |

## 8. Security

Matches PROJET.md §7:
- httpOnly + Secure + SameSite=Lax sessions, Postgres store.
- argon2id with OWASP 2024 parameters.
- Separate rate limits for `/api/auth/*` (50/15 min) and the API (300/min).
- Helmet with a strict CSP.
- OAuth tokens AES-256-GCM encrypted (`TOKEN_ENCRYPTION_KEY` validated by Zod at startup).
- Explicit audit log in the services for every sensitive action.

Vaultwarden: accepted trade-off on the master password (see PROJET.md §7): Cockpit sees the password at `bw unlock` time. A short auto-lock on the Cockpit side is recommended (not implemented to date).

## 9. Open questions not yet settled

Same as PROJET.md §9, still pending:
- Document storage: VPS disk vs S3-compatible
- Discord: official bot vs self-bot (both modes exist in the code, a choice is needed)
- Vaultwarden auto-lock: duration
- Backups: simple pg_dump vs barman/pgbackrest + off-site
- Mobile notifications for reminders
- Strict single user vs multi-user ready for guests

(Reverse proxy: Caddy was chosen for production.)

## 10. Recommended next steps

By impact / cost (only item 6 is still open):

1. ~~**Google Calendar cache** (`evenements_externes`), fixes the calendar slowness~~ Done
2. ~~**Rework `interactionAutoLinkService`** through the existing repositories~~ Done
3. ~~**`buildUpdate` helper** in `db/client.ts` + refactor of the 12 repositories~~ Done (`dynamicUpdate`)
4. ~~**Typed `validate.body<T>()` helper** to remove the `as unknown as`~~ Done (`parsed()`)
5. ~~**Split `InboxPage`** (1067 l.) into sub-files~~ Done
6. **Generic `<EntityPicker>`** to merge the 4 pickers
7. ~~**Complete the newsletter cycle**: expose `consentement_mailing` in the UI (Brevo paradox)~~ Done
8. ~~**Set `interactions.origine_email`** in `gmailInboxService`~~ Done (set by `InteractionFromMailModal` when an interaction is logged from an e-mail)
