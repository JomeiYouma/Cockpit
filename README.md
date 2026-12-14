# Cockpit

Self-hosted personal tool: freelance CRM, unified inbox, tasks, notes, documents and integrations (Gmail, Google Calendar, IMAP/SMTP, Notion, Discord, WhatsApp, Brevo, Vaultwarden).

Personal project, single user, deployed on a private VPS (no public demo). It started as a fork of Atelier 21's internal CRM and was refocused on personal use; see [PROJET.md](./PROJET.md) for the vision, the data model and the roadmap, and [ETAT.md](./ETAT.md) for a snapshot of the current state. The interface is in French.

## Features

- **CRM**: contacts, organisations, projects, interactions, events, with duplicate detection and field-by-field merge.
- **Tasks**: Notion-like tasks with markdown description, checklist, recurrence and automatic follow-up tasks created from interactions.
- **Unified inbox**: several Gmail (API) and IMAP accounts, plus Discord and WhatsApp tabs; reply, log an interaction from an e-mail, quick contact creation.
- **Calendar and dashboard**: Cockpit events and a local cache of Google Calendar events, daily digest notification.
- **Notes and documents**: markdown notes linked to contacts/projects/tasks, document upload.
- **Integrations**: Notion pages (read-only), Brevo newsletter sync, Vaultwarden vault through `bw serve`.
- **Admin**: users and roles, cron job monitoring and manual triggers, database diagram and SQL dump, audit log.

## Stack

- Backend: Node.js 20+, Express, TypeScript, PostgreSQL 16, node-pg-migrate, Zod, Pino, node-cron, argon2id sessions stored in Postgres.
- Frontend: React 18, Vite, React Router, TanStack Query, Tailwind CSS.
- Production: Docker Compose (Postgres + API + Caddy serving the SPA with automatic HTTPS).

## Quick start (local development)

### Prerequisites
- Node.js 20+ and npm
- Docker (for the development PostgreSQL)

### Start PostgreSQL
```bash
docker compose up -d
```
Postgres listens on `localhost:5434` (database `cockpit`, user `cockpit`, password `cockpit`).
Adminer is available at http://localhost:8081 (system: PostgreSQL, server: `postgres`).

### Backend
```bash
cd backend
cp .env.example .env       # works as is for local use; adjust if needed
npm install
npm run migrate:up         # apply the migrations
npm run dev                # API on http://localhost:3001
```

`backend/.env.example` creates a first admin account on startup (`admin@example.com` / `change-me-please`, see `ADMIN_BOOTSTRAP_*`). Log in, then remove those variables from `.env`. The Google OAuth placeholders are enough as long as the Gmail / Calendar integrations are not used.

### Frontend
```bash
cd frontend
npm install
npm run dev                # Vite on http://localhost:5174, proxies /api to :3001
```

### Backend scripts
| Script | Action |
|---|---|
| `npm run dev` | API in watch mode (tsx) |
| `npm run build` | Compile TS → `dist/` |
| `npm start` | Run `dist/` (production) |
| `npm run migrate:up` | Apply pending migrations |
| `npm run migrate:up:prod` | Apply the compiled migrations (`dist/migrations`, used by the Docker image) |
| `npm run migrate:down` | Roll back the last migration |
| `npm run migrate:create -- migration_name` | Create a new migration |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run typecheck` | TypeScript without emitting |

### Frontend scripts
| Script | Action |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run format` | Prettier |

`npm run lint` exists in the frontend but currently fails: the frontend has no ESLint flat config (`eslint.config.js`) for ESLint 9.

### Windows launcher (optional)
`scripts/cockpit_launcher/launcher.py` is a small Tkinter GUI that starts/stops Docker Desktop, the compose stack, the backend and the frontend on Windows (`python scripts/cockpit_launcher/launcher.py`).

## Deployment

See [DEPLOIEMENT.md](./DEPLOIEMENT.md) for the VPS deployment with `docker-compose.prod.yml`.

## Project layout
```
cockpit/
├── PROJET.md               # vision, specification, roadmap
├── ETAT.md                 # snapshot of the project state vs the spec
├── DEPLOIEMENT.md          # VPS deployment guide
├── docker-compose.yml      # Postgres + Adminer for development
├── docker-compose.prod.yml # production stack (db + backend + Caddy)
├── backend/                # Node/TS/Express API (routes → services → repositories)
├── frontend/               # React/Vite SPA (+ Caddyfile for production)
└── scripts/cockpit_launcher/  # optional Windows GUI launcher
```

## Migration status

The rework was done in phases (details in [PROJET.md §8](./PROJET.md#8-implementation-roadmap)):

- [x] **Phase A**: scoping & rebrand (docs + package names)
- [x] **Phase B**: username/password auth instead of Google SSO
- [x] **Phase C**: DB schema rework (Atelier 21 pruning + new enums + Notion-like tasks)
- [x] **Phase D**: frontend rewire (personal dashboard + tasks/notes/documents/inbox pages)
- [x] **Phase E**: integrations (Gmail and IMAP inboxes, Calendar, Notion, Discord, WhatsApp, Brevo, Vaultwarden)
- [x] **Phase F**: VPS deployment

Development ports are shifted so they do not clash with the Atelier 21 CRM running alongside:
- Backend: `3001` (Atelier 21: `3000`)
- Frontend: `5174` (Atelier 21: `5173`)
- Postgres: `5434` (Atelier 21: `5433`)
- Adminer: `8081` (Atelier 21: `8080`)
