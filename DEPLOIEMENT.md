# Déploiement de Cockpit sur un VPS

Cockpit se déploie en trois conteneurs Docker orchestrés par
`docker-compose.prod.yml` :

| Service   | Rôle                                                        |
|-----------|-------------------------------------------------------------|
| `db`      | PostgreSQL 16 (données persistées dans un volume)           |
| `backend` | API Node/Express — applique les migrations puis démarre     |
| `web`     | Caddy — sert le SPA React et relaie `/api/*` vers `backend` |

Caddy obtient et renouvelle automatiquement le certificat HTTPS
(Let's Encrypt). Aucun reverse-proxy externe n'est nécessaire.

---

## 1. Prérequis

- Un VPS sous Linux (Debian/Ubuntu recommandé), avec les ports **80** et
  **443** ouverts.
- **Docker** et le plugin **Docker Compose** installés :
  ```sh
  curl -fsSL https://get.docker.com | sh
  ```
- Un **nom de domaine** dont l'enregistrement DNS `A` (et `AAAA` si IPv6)
  pointe vers l'IP publique du VPS.

---

## 2. Récupérer le code

```sh
git clone <url-du-dépôt> cockpit
cd cockpit
```

---

## 3. Configurer les variables d'environnement

Deux fichiers sont à créer (aucun n'est versionné).

### 3.1 `.env` à la racine — pour Docker Compose

```sh
cp .env.prod.example .env
```

Éditer `.env` :
- `POSTGRES_PASSWORD` : un mot de passe fort.
- `DOMAIN` : le nom de domaine public (ex. `cockpit.exemple.com`).
- `ACME_EMAIL` : l'adresse e-mail pour les avis Let's Encrypt.

### 3.2 `backend/.env.production` — pour l'API

```sh
cp backend/.env.production.example backend/.env.production
```

Éditer `backend/.env.production` :

- **`DATABASE_URL`** — remplacer le mot de passe par celui choisi en 3.1.
  L'hôte reste `db` (nom du service Docker).
- **`SESSION_SECRET`** — générer : `openssl rand -hex 24`
- **`TOKEN_ENCRYPTION_KEY`** — générer : `openssl rand -hex 32`
  (exactement 64 caractères hexadécimaux).
- **`GOOGLE_REDIRECT_URI`** et **`FRONTEND_ORIGIN`** — remplacer
  `cockpit.exemple.com` par le domaine réel.
- **`ADMIN_BOOTSTRAP_EMAIL`** / **`ADMIN_BOOTSTRAP_PASSWORD`** — définir
  pour que le premier compte admin soit créé au démarrage (mot de passe
  ≥ 12 caractères). À retirer après le premier login.
- Les intégrations optionnelles (Brevo, Discord, Vaultwarden, WhatsApp)
  peuvent rester vides : elles sont inertes tant qu'elles ne sont pas
  configurées.

> ⚠️ Le mot de passe PostgreSQL doit être **identique** dans `.env`
> (`POSTGRES_PASSWORD`) et dans `backend/.env.production` (`DATABASE_URL`).

---

## 4. Premier déploiement

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

Au démarrage, le conteneur `backend` applique automatiquement toutes les
migrations de la base. Suivre les logs :

```sh
docker compose -f docker-compose.prod.yml logs -f
```

Une fois Caddy prêt, ouvrir `https://<DOMAIN>` et se connecter avec le
compte admin bootstrap.

---

## 5. Mises à jour

```sh
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Les nouvelles migrations sont appliquées automatiquement au redémarrage du
backend. Les volumes (base, uploads, session WhatsApp) sont conservés.

---

## 6. Sauvegardes

Si `BACKUP_DIR` est défini (par défaut `backups`), un dump PostgreSQL est
écrit chaque nuit à 3 h dans le volume `backups`, avec rotation selon
`BACKUP_RETENTION_DAYS`.

Dump manuel immédiat :

```sh
docker compose -f docker-compose.prod.yml exec db \
  pg_dump -U cockpit cockpit > cockpit-$(date +%F).sql
```

Restauration :

```sh
cat cockpit-AAAA-MM-JJ.sql | docker compose -f docker-compose.prod.yml exec -T db \
  psql -U cockpit -d cockpit
```

---

## 7. Intégrations optionnelles

- **Google (Gmail / Calendar)** — dans Google Cloud Console, ajouter
  `https://<DOMAIN>/api/integrations/google/callback` aux URI de
  redirection autorisées, puis renseigner `GOOGLE_CLIENT_ID` /
  `GOOGLE_CLIENT_SECRET`.
- **Discord** — renseigner `DISCORD_BOT_TOKEN` (activer l'intent
  *Message Content* dans le portail développeur Discord).
- **WhatsApp** — passer `WHATSAPP_ENABLED=true`, redémarrer le backend,
  puis scanner le QR code affiché dans la page WhatsApp de l'app. La
  session est persistée dans le volume `wwebjs`.
- **Coffre-fort Vaultwarden** — lancer `bw serve` sur l'hôte du VPS ;
  le backend l'atteint via `http://host.docker.internal:8087`
  (`BW_SERVE_URL`).

---

## 8. Dépannage

| Symptôme                                  | Piste                                                                        |
|-------------------------------------------|------------------------------------------------------------------------------|
| Caddy ne délivre pas de certificat        | Vérifier que le DNS pointe sur le VPS et que les ports 80/443 sont ouverts.   |
| `backend` redémarre en boucle             | `docker compose -f docker-compose.prod.yml logs backend` — souvent une variable manquante/invalide. |
| Échec des migrations                      | Vérifier `DATABASE_URL` et que le service `db` est *healthy*.                 |
| WhatsApp ne se connecte pas               | Re-scanner le QR ; supprimer le volume `wwebjs` pour repartir de zéro.        |

Arrêter la pile : `docker compose -f docker-compose.prod.yml down`
(ajouter `-v` pour **supprimer aussi les volumes** — destructif).
