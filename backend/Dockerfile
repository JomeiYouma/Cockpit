# syntax=docker/dockerfile:1

# ---------- Build stage ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Puppeteer (a whatsapp-web.js dependency): its bundled Chromium is not used,
# the system Chromium installed in the runtime image is used instead.
ENV PUPPETEER_SKIP_DOWNLOAD=true

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY migrations ./migrations
RUN npm run build

# ---------- Runtime stage ----------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PUPPETEER_SKIP_DOWNLOAD=true
# whatsapp-web.js drives this Chromium binary; whatsappService.ts reads this variable.
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Chromium (WhatsApp Web), PostgreSQL client (pg_dump for the backup job),
# fonts + certificates.
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      postgresql-client \
      ca-certificates \
      fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# Directories mounted as volumes (uploads, WhatsApp session, backup dumps).
RUN mkdir -p uploads .wwebjs_auth backups

EXPOSE 3001

# Apply the migrations (from the compiled files), then start the API.
CMD ["sh", "-c", "npm run migrate:up:prod && node dist/src/index.js"]
