# Deploying Cockpit on a VPS

Cockpit is deployed as three Docker containers orchestrated by
`docker-compose.prod.yml`:

| Service   | Role                                                         |
|-----------|--------------------------------------------------------------|
| `db`      | PostgreSQL 16 (data persisted in a volume)                   |
| `backend` | Node/Express API: applies the migrations, then starts        |
| `web`     | Caddy: serves the React SPA and proxies `/api/*` to `backend` |

Caddy obtains and renews the HTTPS certificate automatically
(Let's Encrypt). No external reverse proxy is needed.

---

## 1. Prerequisites

- A Linux VPS (Debian/Ubuntu recommended) with ports **80** and **443**
  open.
- **Docker** and the **Docker Compose** plugin installed:
  ```sh
  curl -fsSL https://get.docker.com | sh
  ```
- A **domain name** whose DNS `A` record (and `AAAA` for IPv6) points to
  the VPS public IP.

---

## 2. Get the code

```sh
git clone <repository-url> cockpit
cd cockpit
```

---

## 3. Configure the environment variables

Two files must be created (neither is versioned).

### 3.1 `.env` at the repo root, for Docker Compose

```sh
cp .env.prod.example .env
```

Edit `.env`:
- `POSTGRES_PASSWORD`: a strong password.
- `DOMAIN`: the public domain name (e.g. `cockpit.example.com`).
- `ACME_EMAIL`: the e-mail address for Let's Encrypt notices.

### 3.2 `backend/.env.production`, for the API

```sh
cp backend/.env.production.example backend/.env.production
```

Edit `backend/.env.production`:

- **`DATABASE_URL`**: replace the password with the one chosen in 3.1.
  The host stays `db` (Docker service name).
- **`SESSION_SECRET`**: generate with `openssl rand -hex 24`
- **`TOKEN_ENCRYPTION_KEY`**: generate with `openssl rand -hex 32`
  (exactly 64 hexadecimal characters).
- **`GOOGLE_CLIENT_ID`** / **`GOOGLE_CLIENT_SECRET`**: required at startup.
  Put the real values to use Gmail / Calendar (see section 7), or any
  non-empty placeholder otherwise.
- **`GOOGLE_REDIRECT_URI`** and **`FRONTEND_ORIGIN`**: replace
  `cockpit.exemple.com` with the real domain.
- **`ADMIN_BOOTSTRAP_EMAIL`** / **`ADMIN_BOOTSTRAP_PASSWORD`**: uncomment and
  set them so the first admin account is created at startup (password
  ≥ 12 characters). Comment them out again after the first login: an empty
  value fails validation and the backend would not start.
- The optional integrations (Brevo, Discord, Vaultwarden, WhatsApp) can stay
  empty: they are inactive until configured. `BREVO_LIST_ID` is the
  exception: leave it commented out unless the list must be pinned.

> ⚠️ The PostgreSQL password must be **identical** in `.env`
> (`POSTGRES_PASSWORD`) and in `backend/.env.production` (`DATABASE_URL`).

---

## 4. First deployment

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

On startup, the `backend` container applies every database migration
automatically. Follow the logs:

```sh
docker compose -f docker-compose.prod.yml logs -f
```

Once Caddy is ready, open `https://<DOMAIN>` and log in with the bootstrap
admin account.

---

## 5. Updates

```sh
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

New migrations are applied automatically when the backend restarts. The
volumes (database, uploads, WhatsApp session, backups) are kept.

---

## 6. Backups

If `BACKUP_DIR` is set (`backups` in the example), a PostgreSQL dump is
written every night at 3 a.m. to the `backups` volume, with a rotation based
on `BACKUP_RETENTION_DAYS`. Uploaded documents live in the `uploads` volume
and are not part of this dump: back that volume up separately.

Immediate manual dump:

```sh
docker compose -f docker-compose.prod.yml exec db \
  pg_dump -U cockpit cockpit > cockpit-$(date +%F).sql
```

Restore:

```sh
cat cockpit-YYYY-MM-DD.sql | docker compose -f docker-compose.prod.yml exec -T db \
  psql -U cockpit -d cockpit
```

---

## 7. Optional integrations

- **Google (Gmail / Calendar)**: in Google Cloud Console, add
  `https://<DOMAIN>/api/integrations/google/callback` to the authorised
  redirect URIs, then fill in `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
- **Discord**: set `DISCORD_BOT_TOKEN` (enable the *Message Content* intent
  in the Discord developer portal), or `DISCORD_USER_TOKEN` for the self-bot
  mode (reads personal DMs, against the Discord ToS).
- **Notion**: set `NOTION_TOKEN` and either `NOTION_DATABASE_ID` or
  `NOTION_ROOT_PAGE_ID` (see `backend/src/config/env.ts`).
- **WhatsApp**: set `WHATSAPP_ENABLED=true`, restart the backend, then scan
  the QR code shown on the app's WhatsApp page. The session is persisted in
  the `wwebjs` volume.
- **Vaultwarden vault**: run `bw serve` on the VPS host; the backend reaches
  it through `http://host.docker.internal:8087` (`BW_SERVE_URL`).

---

## 8. Troubleshooting

| Symptom                                  | Lead                                                                         |
|------------------------------------------|------------------------------------------------------------------------------|
| Caddy does not issue a certificate       | Check that the DNS points to the VPS and that ports 80/443 are open.         |
| `backend` keeps restarting               | `docker compose -f docker-compose.prod.yml logs backend`: usually a missing/invalid variable (`Invalid configuration`). |
| Migrations fail                          | Check `DATABASE_URL` and that the `db` service is *healthy*.                  |
| WhatsApp does not connect                | Scan the QR code again; delete the `wwebjs` volume to start from scratch.     |

Stop the stack: `docker compose -f docker-compose.prod.yml down`
(add `-v` to **also delete the volumes**, which is destructive).
