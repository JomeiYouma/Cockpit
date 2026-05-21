# CRM Atelier 21 — Archive projet & spécifications techniques

> Document de référence. Décrit l'idée, le périmètre, le modèle de données, les choix techniques et l'architecture du CRM interne d'Atelier 21. Toute évolution structurante (schéma, stack, intégration) doit être reportée ici.

---

## 1. Idée du projet

### Contexte
Atelier 21 est une association qui pilote plusieurs programmes simultanément :

- **Paléo-énergétique**
- **SolarSoundSystem**
- **Académie 21**
- **RegenBox**
- **Rétrofutur Museum**
- **Solidarité Énergétique**

Aujourd'hui, les contacts, partenaires, financeurs, événements et relances sont éparpillés dans des fichiers Excel par projet, sans vue transverse, sans historique unifié, sans automatisation.

### Objectif
Un **CRM interne, sobre, possédé**, qui :

- Centralise contacts, organisations, projets, interactions, actions et événements.
- Permet à l'équipe d'avoir une vue transverse (un partenaire qui touche plusieurs projets) et des vues filtrées par projet ou par métier (presse, financeurs, chercheurs…).
- Automatise les flux récurrents : déduplication à la saisie, génération d'actions de relance, envois Gmail depuis templates, synchronisation newsletter Sendy.
- Reste maintenable par l'équipe interne (pas de black box no-code, pas de dépendance à un outil tiers payant).

### Non-objectifs
- Pas un outil de gestion de projet (pas de Gantt, pas de timetracking).
- Pas un outil de marketing automation grand public (Sendy gère les newsletters, c'est tout).
- Pas un outil exposé au public — usage strictement interne.

---

## 2. Stack technique

| Couche | Choix | Notes |
|---|---|---|
| Backend | **Node.js + Express en TypeScript** | API REST classique |
| Base de données | **PostgreSQL** | Enums natifs, citext pour les emails |
| Migrations | **node-pg-migrate** | Migrations TS, up/down explicites |
| Authentification | **Google SSO (OAuth2)** | Réutilise le même OAuth2 que Gmail |
| Sessions | **express-session + connect-pg-simple** | Store en Postgres, cookies httpOnly |
| Logging technique | **Pino** | JSON structuré, pretty en dev |
| Logging métier | Table **`audit_log`** en DB | Traçabilité des actions sensibles |
| Validation | **Zod** | Schémas requêtes + env vars |
| Intégration mail | **Gmail API (googleapis)** | Envois + brouillons depuis templates |
| Intégration newsletter | **API Sendy** (HTTP) | Synchro des segments |
| Scheduler | **node-cron** | Jobs in-process |
| Frontend | **Vite + React + React Router + TanStack Query** | SPA |
| Hébergement | **VPS auto-hébergé** | Docker en prod, systemd ou pm2 |

### Conventions
- **Base** : `snake_case` partout (`id_contact`, `nom_complet`, `date_creation`).
- **Code JS/TS** : `camelCase` partout (`idContact`, `nomComplet`, `dateCreation`).
- **Mapping** : exclusivement dans la couche `repositories/`. Tout ce qui sort d'un repository est déjà en camelCase.

### Hors-stack volontairement
- Pas d'ORM lourd (pas de Prisma, pas de TypeORM, pas de Sequelize). SQL paramétré direct via `pg`.
- Pas de Baserow, pas de n8n, pas de Zapier.
- Pas de Redis pour l'instant (jobs node-cron in-process suffisent au volume actuel).

---

## 3. Modèle de données

13 tables au total : 11 tables métier décrites au brief + `users` (équipe interne) + `audit_log` + `evenements_equipe` (table de liaison normalisée pour l'équipe présente à un événement).

### Tables métier

| Table | Rôle |
|---|---|
| `users` | Membres de l'équipe interne, auth Google SSO, rôles (admin/membre/lecteur). |
| `contacts` | Personnes physiques (partenaires, presse, chercheurs, etc.). |
| `organisations` | Structures (associations, collectivités, entreprises, etc.). |
| `projets` | Référentiel des 6 programmes Atelier 21. |
| `contacts_projets` | Liaison M:N contacts ↔ projets avec rôle. |
| `organisations_projets` | Liaison M:N organisations ↔ projets avec type de relation. |
| `interactions` | Historique de tous les échanges (mail, appel, visio, événement…). |
| `actions` | Relances et prochaines étapes à faire. |
| `evenements` | Événements générateurs de contacts (festivals, salons, conférences). |
| `evenements_equipe` | Liaison M:N événements ↔ membres de l'équipe présents. |
| `templates_emails` | Bibliothèque de mails types avec variables dynamiques. |
| `mailing_segments` | Listes newsletter Sendy. |
| `contacts_mailing` | Liaison contacts ↔ segments newsletter avec statut de sync. |
| `audit_log` | Traçabilité des actions métier (qui, quand, quoi). |

### Enums PostgreSQL
- `role_user` (admin, membre, lecteur)
- `priorite` (basse, moyenne, haute, critique)
- `statut_contact` (12 valeurs)
- `niveau_relation` (froid, tiède, chaud, stratégique)
- `type_organisation` (11 valeurs)
- `role_contact_projet` (10 valeurs)
- `type_relation_organisation_projet` (10 valeurs)
- `type_interaction` (15 valeurs)
- `canal_interaction` (6 valeurs)
- `origine_email` (4 valeurs)
- `type_action` (11 valeurs)
- `statut_action` (4 valeurs)
- `statut_subscription` (5 valeurs)
- `type_message` (8 valeurs, pour les templates)

Référence : `backend/src/db/migrations/*_init.ts` pour le DDL exhaustif (la source de vérité).

### Variables dynamiques de templates
`{{prenom}}`, `{{nom}}`, `{{organisation}}`, `{{projet}}`, `{{evenement}}`, `{{lien_dossier}}`, `{{signature}}`

---

## 4. Intégrations externes

### Gmail (OAuth2)
- Envoi de mails personnalisés depuis une adresse Atelier 21.
- Génération de brouillons Gmail depuis un template + données contact.
- Chaque envoi crée automatiquement une ligne dans `interactions` (avec `origine_email` et `email_message_id` pour la déduplication).
- Stockage du refresh_token chiffré dans `users` (envoi *au nom de l'utilisateur*) ou compte de service unique selon le flow.

### Sendy (HTTP API)
- Synchronisation des contacts vers les listes Sendy via leur API.
- Déclenchée par un job toutes les 15 min : tout `contacts_mailing` avec `statut_subscription = 'a_synchroniser'` est poussé puis marqué `synchronise` ou `erreur`.
- Sendy n'est **utilisé QUE pour les newsletters**, jamais pour les mails relationnels.

---

## 5. Architecture backend

Modèle 3 couches strictes :

```
HTTP request
    ↓
Route (Express)        — parsing, validation Zod, formatage réponse
    ↓
Service                — logique métier, transactions, orchestration
    ↓
Repository             — SQL paramétré, mapping snake↔camel
    ↓
PostgreSQL
```

- Aucune logique métier dans les routes.
- Aucun SQL hors des repositories.
- Les jobs (`src/jobs/`) appellent les **mêmes services** que les routes — pas de duplication.
- Gestion d'erreurs centralisée via `lib/errors.ts` (hiérarchie `AppError`) et `middleware/errorHandler.ts`.
- Audit log écrit explicitement dans les services aux points sensibles (création, modification, suppression, envoi de mail, sync Sendy).

### Auth flow (Google SSO)
1. `GET /api/auth/google` → redirection consent screen Google.
2. `GET /api/auth/google/callback` → échange code, vérif id_token, upsert user (clé `google_sub`), création session.
3. `GET /api/auth/me` → utilisateur courant.
4. `POST /api/auth/logout` → destruction session.

### Middleware
- `authRequired` (401 si pas de session)
- `requireRole('admin')` (403 si rôle insuffisant)
- `validate(schema)` (400 si zod fail)
- `errorHandler` (catch-all, log + JSON propre)
- `requestLogger` (Pino + req id)

---

## 6. Fonctionnalités

### CRUD complet
Sur toutes les tables, avec soft-delete (`actif = false`) plutôt que `DELETE` physique.

### Vues métier dédiées
- Contacts actifs (par défaut)
- Nouveaux contacts à qualifier
- Interactions récentes
- Actions à faire cette semaine
- Actions en retard
- Contacts sans suivi depuis 6 mois
- Vues par projet (contacts, organisations, interactions, actions, templates)
- Vues par métier : presse, financeurs, chercheurs, collectivités, festivals, musées, universités

### Déduplication
- Avant création contact : match email (case-insensitive) OU (nom + organisation).
- Avant création organisation : match nom normalisé OU site_web.
- En cas de match, l'UI propose : utiliser l'existant / fusionner / forcer la création.

### Jobs automatisés
1. **Collecte formulaire** (endpoint public, pas un cron) : `POST /api/public/formulaire-contact` → dédup → création contact + org + interaction + rattachement projet + ajout newsletter si consentement.
2. **Sync newsletter → Sendy** (toutes les 15 min) : push des `a_synchroniser`, log du résultat.
3. **Génération action depuis interaction** (chaque minute) : si `interactions.suite_a_donner` non vide ET `action_generee = false` → crée une `action` + marque `action_generee = true`.
4. **Envoi / brouillon Gmail depuis template** : déclenché par UI, pas par cron. Injecte variables, crée brouillon ou envoie, crée interaction.
5. **Alerte actions en retard** (chaque lundi 8h en semaine) : mail récap interne par responsable.

---

## 7. Sécurité

- **Sessions httpOnly + Secure + SameSite=Lax**, stockées en Postgres.
- **CSRF** : protection via SameSite=Lax + vérification d'origine ; pas de token CSRF custom tant qu'on est en cookies SameSite stricts.
- **Helmet** activé en prod.
- **Rate limiting** sur les routes publiques (`/api/public/*` et `/api/auth/*`).
- **Secrets** validés au démarrage via Zod (env.ts). Plante immédiatement si une env var manque.
- **Refresh tokens Gmail** chiffrés en DB (à venir, voir TODO).
- **Audit log** : trace toute action sensible avec acteur, IP, user-agent, payload (diff).

---

## 8. Roadmap d'implémentation

- [x] **(a)** Cadrage + spécifications
- [x] **(b)** Init repo + tooling TS + structure de dossiers + docker-compose Postgres
- [x] **(c)** Migration `init` complète (DDL des 14 tables) + seed des 6 projets
- [x] **(d)** Module `users` + auth Google SSO complet + sessions + audit log
- [x] **(e)** Module `contacts` (CRUD + déduplication) + module `organisations`
- [x] **(f)** Module `projets` + tables de liaison (contacts_projets, organisations_projets)
- [x] **(g)** Module `interactions` + `actions` (CRUD + filtres riches ; génération auto en (n))
- [x] **(h)** Module `evenements` + `evenements_equipe`
- [x] **(i)** Module `templates_emails` + moteur de variables dynamiques
- [x] **(j)** Intégration Gmail (envoi + brouillon depuis template) — refresh token per-user chiffré AES-256-GCM
- [x] **(k)** Module `mailing_segments` + `contacts_mailing` + intégration Sendy
- [x] **(l)** Vues métier filtrées
- [x] **(m)** Frontend React (Vite + RR + TanStack Query)
  - [x] M1 — setup Vite/Tailwind/TQ/RR, auth + layout + dashboard + UI primitives
  - [x] M2 — module Contacts complet (pattern de référence pour la suite)
  - [x] M3 — réplication sur orgs, projets, interactions, actions, événements, templates, mailing, vues + page Composer email Gmail
  - [x] M3+ — onglets fiche contact, junctions fiche projet, fiche événement + équipe, admin /users
- [x] **(n)** Jobs cron : `node-cron` scheduler + 3 automatisations + endpoints admin manuels
- [ ] **(n)** Jobs cron (sync Sendy, génération actions, alerte retard)
- [ ] **(o)** Déploiement VPS, sauvegardes, monitoring

---

## 9. Points ouverts à trancher

À mesure que l'implémentation avance, certaines décisions restent à prendre.

- [ ] Enums laissés en `TEXT` libre à figer ou non : `type_projet`, `phase_projet`, `statut_relation` (orgs↔projets), `type_evenement`, `niveau_interet`, `statut_lien`, `source_initiale`, `origine_consentement`, `source_sync`, `signature_type`, `type_segment`.
- [ ] Politique de merge sur doublon (fusion auto vs validation manuelle).
- [ ] Stratégie de stockage des refresh_token Gmail (par user vs compte de service unique).
- [ ] Choix UI : framework CSS (Tailwind, vanilla, autre) — à trancher au démarrage du frontend.
- [ ] Sauvegardes : pg_dump cron + rotation, ou outil dédié (barman, pgbackrest).
- [ ] Monitoring en prod : juste les logs Pino + journalctl, ou stack plus complète (Grafana + Loki) ?

---

## 10. Historique des décisions

| Date | Décision | Motif |
|---|---|---|
| 2026-05-20 | Stack TS/Express/Postgres/node-pg-migrate retenue | Maintenabilité long terme par équipe interne |
| 2026-05-20 | Google SSO plutôt que JWT email/pwd | Réutilise OAuth Gmail, pas de mot de passe à gérer |
| 2026-05-20 | Table `users` normalisée, FK partout | Remplace les champs textuels `responsable_interne` éparpillés |
| 2026-05-20 | Pino + table `audit_log` | Sépare log technique (Pino) et traçabilité métier (DB) |
| 2026-05-20 | TanStack Query côté front | Cache/fetch déclaratif sur un CRM data-heavy |
| 2026-05-20 | `snake_case` DB / `camelCase` JS | Idiomatique des deux côtés, mapping en repository |
| 2026-05-20 | Restriction login par `ALLOWED_EMAIL_DOMAINS` | Évite que n'importe quel compte Google puisse se connecter au CRM interne |
| 2026-05-20 | Premier user → admin auto | Bootstrap : si aucun admin n'existe en DB, le premier qui se connecte devient admin |
| 2026-05-21 | Gmail envoi au nom de chaque user | Plus de transparence pour le destinataire, mail dans la boîte envoyée Gmail de l'auteur. Refresh token chiffré AES-256-GCM via `TOKEN_ENCRYPTION_KEY`. |
