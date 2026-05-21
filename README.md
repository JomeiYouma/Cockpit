# CRM Atelier 21

CRM interne pour l'association Atelier 21. Voir [PROJET.md](./PROJET.md) pour le détail de l'idée, du modèle de données et des choix techniques.

## Quick start

### Prérequis
- Node.js 20+
- Docker (pour PostgreSQL en dev)
- npm

### Lancer la base PostgreSQL en local
```bash
docker compose up -d
```
Postgres écoute sur `localhost:5433` (db: `crm_atelier21`, user: `crm`, mdp: `crm`). Le port `5432` est laissé libre pour un éventuel Postgres natif déjà installé.
Adminer disponible sur http://localhost:8080 (system: PostgreSQL, server: `postgres`).

### Backend
```bash
cd backend
cp .env.example .env       # remplir les valeurs
npm install
npm run migrate:up         # applique les migrations
npm run seed               # insère les 6 projets Atelier 21
npm run dev                # démarre l'API sur http://localhost:3000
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

## Arborescence
```
crm-atelier21/
├── PROJET.md             # archive idée + specs
├── README.md             # ce fichier
├── docker-compose.yml    # Postgres + Adminer pour dev
├── backend/              # API Node/TS/Express
└── frontend/             # SPA React/Vite (à venir)
```
