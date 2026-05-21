# Cockpit

Utilitaire personnel auto-hébergé : CRM freelance, inbox unifiée, tâches, documents, intégrations (Gmail, Calendar, Notion, Discord, Vaultwarden, …).

Fork du CRM interne d'Atelier 21, repivoté pour un usage perso mono-utilisateur. Voir [PROJET.md](./PROJET.md) pour la vision complète, le modèle de données cible et la roadmap.

> Le projet est en cours de refonte. La base technique (Express/Postgres/React) est conservée mais le métier "asso Atelier 21" est progressivement remplacé par le scope perso. Voir la section *État de la migration* plus bas.

## Quick start

### Prérequis
- Node.js 20+
- Docker (pour PostgreSQL en dev)
- npm

### Lancer la base PostgreSQL en local
```bash
docker compose up -d
```
Postgres écoute sur `localhost:5434` (db: `cockpit`, user: `cockpit`, mdp: `cockpit`).
Adminer disponible sur http://localhost:8081 (system: PostgreSQL, server: `postgres`).

### Backend
```bash
cd backend
cp .env.example .env       # remplir les valeurs
npm install
npm run migrate:up         # applique les migrations
npm run dev                # démarre l'API sur http://localhost:3000
```

### Frontend
```bash
cd frontend
npm install
npm run dev                # Vite sur http://localhost:5173
```

### Scripts disponibles (backend)
| Script | Action |
|---|---|
| `npm run dev` | API en watch mode (tsx) |
| `npm run build` | Compile TS → dist/ |
| `npm start` | Lance dist/ (prod) |
| `npm run migrate:up` | Applique les migrations en attente |
| `npm run migrate:down` | Rollback la dernière migration |
| `npm run migrate:create -- nom_migration` | Crée une nouvelle migration |
| `npm run seed` | (Re)applique les seeds |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run typecheck` | TypeScript sans émission |

## Arborescence
```
cockpit/
├── PROJET.md             # vision, spécifications, roadmap
├── README.md             # ce fichier
├── docker-compose.yml    # Postgres + Adminer pour dev
├── backend/              # API Node/TS/Express
└── frontend/             # SPA React/Vite
```

## État de la migration

La refonte se fait par phases (voir détail dans [PROJET.md §8](./PROJET.md#8-roadmap-dimplémentation)) :

- [x] **Phase A** — Cadrage & rebrand (docs + noms de packages)
- [ ] **Phase B** — Auth user/mdp à la place de Google SSO
- [ ] **Phase C** — Refonte schéma DB (élagage Atelier 21 + nouvelles tables)
- [ ] **Phase D** — Frontend rewire (dashboard perso + pages tâches/docs/inbox)
- [ ] **Phase E** — Intégrations (Gmail inbox, Calendar, Notion, Discord, Vaultwarden, …)
- [ ] **Phase F** — Déploiement VPS

Les ports Postgres et Adminer sont décalés pour ne pas entrer en conflit avec le CRM Atelier 21 qui tourne en parallèle :
- Postgres : `5434` (Atelier 21 : `5433`)
- Adminer : `8081` (Atelier 21 : `8080`)

En attendant la phase B, l'auth tourne toujours via Google SSO et le schéma DB est celui hérité d'Atelier 21. Si tu as déjà un `backend/.env` local, mets à jour `DATABASE_URL` pour pointer sur la nouvelle DB Cockpit (`postgres://cockpit:cockpit@localhost:5434/cockpit`). La DB Atelier 21 d'origine (port 5433) reste intacte côté projet CRM.
