# syntax=docker/dockerfile:1

# ---------- Étape build ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Puppeteer (dépendance de whatsapp-web.js) : on n'utilise pas son Chromium
# embarqué, on s'appuiera sur le Chromium système installé dans l'image runtime.
ENV PUPPETEER_SKIP_DOWNLOAD=true

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY migrations ./migrations
RUN npm run build

# ---------- Étape runtime ----------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PUPPETEER_SKIP_DOWNLOAD=true
# whatsapp-web.js pilote ce binaire Chromium ; whatsappService.ts lit cette var.
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Chromium (WhatsApp Web), client psql (pour les dumps du job de backup),
# polices + certificats.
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

# Répertoires montés en volumes (uploads, session WhatsApp, dumps de backup).
RUN mkdir -p uploads .wwebjs_auth backups

EXPOSE 3001

# Applique les migrations (sur les fichiers compilés) puis démarre l'API.
CMD ["sh", "-c", "npm run migrate:up:prod && node dist/src/index.js"]
