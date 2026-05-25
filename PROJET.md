# Cockpit — Archive projet & spécifications techniques

> Document de référence. Décrit l'idée, le périmètre, le modèle de données, les choix techniques et l'architecture de Cockpit, l'utilitaire perso de Youma. Toute évolution structurante (schéma, stack, intégration) doit être reportée ici.

> **Note de pivot** : ce projet est un fork du CRM interne d'Atelier 21. La base technique (Express/Postgres/React) est conservée et adaptée à un usage perso mono-utilisateur (extensible multi-user plus tard). Voir section 10 pour l'historique.

---

## 1. Idée du projet

### Contexte
Activité de freelance dev + besoins perso éparpillés dans des outils tiers (Notion pour les tâches, Gmail pour les mails, navigateur pour les mots de passe, fichiers locaux pour les documents importants…). Trop de surface, pas de vue unifiée.

### Objectif
Un **hub personnel auto-hébergé**, accessible depuis n'importe quel device via login email/mdp, qui :

- Centralise mes **contacts, organisations (clients/prestataires), projets, interactions et tâches** (côté CRM freelance).
- Agrège mes **boîtes de réception** (Gmail, Discord, et best-effort sur WhatsApp/LinkedIn) dans une vue unifiée.
- Sert de **dashboard** : tâches du jour, prochains événements calendrier, derniers messages, raccourcis vers docs importants.
- Centralise mes **documents** (CV à jour, contrats, factures, justificatifs).
- S'intègre à mon **gestionnaire de mots de passe** auto-hébergé (Vaultwarden via `bw serve`).
- Reste **possédé, sobre, maintenable seul** : pas de SaaS payant, pas de dépendance critique à un service externe.

### Non-objectifs
- Pas un outil multi-tenant ouvert au public.
- Pas un Notion / Obsidian de remplacement (les notes longues restent ailleurs ; ici on stocke des notes courtes liées à un contact/projet/tâche).
- Pas un outil de gestion de projet client lourd (pas de Gantt, pas de timetracking).
- Pas un MTA : Cockpit consomme les APIs des messageries, il ne les remplace pas.

---

## 2. Stack technique

| Couche | Choix | Notes |
|---|---|---|
| Backend | **Node.js + Express en TypeScript** | API REST classique |
| Base de données | **PostgreSQL** | Enums natifs, citext pour les emails |
| Migrations | **node-pg-migrate** | Migrations TS, up/down explicites |
| Authentification | **Email + mot de passe (argon2id)** | Mono-user au démarrage, multi-user prêt (table `users` conservée) |
| Sessions | **express-session + connect-pg-simple** | Store en Postgres, cookies httpOnly Secure SameSite=Lax |
| Logging technique | **Pino** | JSON structuré, pretty en dev |
| Logging métier | Table **`audit_log`** en DB | Traçabilité des actions sensibles |
| Validation | **Zod** | Schémas requêtes + env vars |
| Intégration mail | **Gmail API (googleapis)** | Inbox + envoi + brouillons depuis templates |
| Intégration calendrier | **Google Calendar API** | Lecture/écriture événements |
| Intégration tâches externes | **Notion API** *(optionnel)* | Sync lecture/écriture d'une DB Notion existante |
| Intégration newsletter | **API Brevo** | À brancher quand le besoin freelance se concrétise (remplace l'ex-intégration Sendy) |
| Intégration messagerie chat | **Discord bot / self-bot** | Lecture DMs + serveurs perso |
| Intégration WhatsApp *(optionnel, fragile)* | `whatsapp-web.js` | Session web non-officielle, à activer manuellement |
| Intégration LinkedIn | **Lien raccourci uniquement** | Pas d'API publique propre, on ouvre la web app |
| Intégration Instagram | **Lien raccourci uniquement** | API Graph nécessite un compte Pro + app Meta validée, libs non-off (instagram-private-api) bannissent vite. On ouvre la web app. |
| Gestionnaire de mots de passe | **Vaultwarden auto-hébergé** + `bw serve` CLI | Cockpit appelle l'API REST locale de `bw serve` pour lecture/affichage. Master password déverrouillée par session. |
| Scheduler | **node-cron** | Jobs in-process (sync inbox, rappels, etc.) |
| Frontend | **Vite + React + React Router + TanStack Query** | SPA |
| UI | **Tailwind** | Déjà en place |
| Hébergement | **VPS auto-hébergé** | Docker Compose, reverse proxy (Caddy ou Traefik), HTTPS Let's Encrypt |

### Conventions
- **Base** : `snake_case` partout (`id_contact`, `nom_complet`, `date_creation`).
- **Code JS/TS** : `camelCase` partout (`idContact`, `nomComplet`, `dateCreation`).
- **Mapping** : exclusivement dans la couche `repositories/`. Tout ce qui sort d'un repository est déjà en camelCase.

### Hors-stack volontairement
- Pas d'ORM lourd (pas de Prisma, pas de TypeORM, pas de Sequelize). SQL paramétré direct via `pg`.
- Pas de Baserow, pas de n8n, pas de Zapier.
- Pas de Redis tant que les jobs node-cron in-process suffisent.
- Pas d'OAuth pour le login utilisateur (auth user/mdp simple, Cockpit n'est pas exposé à un large public). Google OAuth reste utilisé **uniquement** pour les intégrations Gmail/Calendar côté serveur.

---

## 3. Modèle de données cible

Hérite du schéma CRM Atelier 21 avec ces transformations principales :

### Tables conservées (cœur CRM perso freelance)
| Table | Rôle |
|---|---|
| `users` | Comptes utilisateurs (mono-user au démarrage). Auth email + mot de passe (argon2id). |
| `contacts` | Personnes : clients, prospects, prestataires, contacts perso. |
| `organisations` | Structures : entreprises clientes, agences, prestataires, etc. |
| `projets` | Référentiel libre des projets (freelance ou perso). **Plus de seed pré-rempli.** |
| `contacts_projets` | Liaison M:N contacts ↔ projets avec rôle. |
| `organisations_projets` | Liaison M:N organisations ↔ projets avec type de relation. |
| `interactions` | Historique de tous les échanges (mail, appel, visio, événement, message…). |
| `evenements` | Événements générateurs de contacts (salons, meetups, conférences). |
| `templates_emails` | Bibliothèque de mails types avec variables dynamiques. |
| `audit_log` | Traçabilité des actions sensibles (qui, quand, quoi). |

### Tables renommées / refondues
| Avant | Après | Changement |
|---|---|---|
| `actions` | **`taches`** | Fusion des concepts "relance datée" et "tâche libre Notion-like". Champs ajoutés : `description_markdown`, `est_fait` (checkbox), `parent_id` (sous-tâches), `date_echeance` optionnelle. |

### Tables supprimées
| Table | Motif |
|---|---|
| `evenements_equipe` | Mono-user au démarrage, plus pertinent. |
| `mailing_segments`, `contacts_mailing` | Sendy abandonné. Newsletter via Brevo si besoin, avec un schéma plus simple. |

### Nouvelles tables (à introduire, voir roadmap)
| Table | Rôle |
|---|---|
| `documents` | Fichiers importants (CV, contrats, factures, justificatifs). Upload local ou S3-compatible. Tags + version. |
| `notes` | Notes libres polymorphes, rattachables à contact / organisation / projet / tâche. |
| `evenements_externes` | Cache des événements synchronisés depuis Google Calendar (lecture rapide sans appel API à chaque chargement). |
| `messages` | Inbox unifiée : un enregistrement par message reçu (Gmail, Discord, autre). Permet une vue cross-canal. |
| `oauth_tokens` | Tokens OAuth des intégrations externes (Gmail, Calendar, Notion…), chiffrés AES-256-GCM. Sépare clairement les tokens d'intégration du login utilisateur. |

### Enums à génériciser
- `role_contact_projet` → `client`, `prospect`, `prestataire`, `collaborateur`, `contact`, `autre`
- `type_organisation` → `entreprise`, `agence`, `freelance`, `asso`, `collectivite`, `autre`
- `statut_contact` → simplifier (4-5 valeurs : `actif`, `inactif`, `a_qualifier`, `archive`)
- `niveau_relation` → conservé (`froid`, `tiede`, `chaud`, `strategique`)
- `type_interaction`, `canal_interaction` → conservés, ajout de `chat` (Discord/WhatsApp/LinkedIn)
- Nouveaux : `type_document`, `statut_tache`, `priorite_tache`, `canal_message`, `provider_oauth`

### Variables dynamiques de templates
`{{prenom}}`, `{{nom}}`, `{{organisation}}`, `{{projet}}`, `{{evenement}}`, `{{lien_dossier}}`, `{{signature}}`

---

## 4. Intégrations externes

### Authentification — local
Email + mot de passe hashé argon2id. Pas de SSO côté utilisateur. Bootstrap : variable d'env `ADMIN_BOOTSTRAP_EMAIL` permet de créer le premier compte au démarrage si la table `users` est vide.

### Gmail (OAuth2 côté serveur)
- Lecture des messages récents (boîte de réception + dossiers configurés).
- Envoi de mails personnalisés depuis une adresse perso.
- Génération de brouillons Gmail depuis un template + données contact.
- Chaque envoi crée automatiquement une ligne dans `interactions`.
- Tokens OAuth chiffrés AES-256-GCM dans `oauth_tokens`.

### Google Calendar (OAuth2)
- Sync lecture des événements à venir (cache dans `evenements_externes`).
- Création d'événements depuis Cockpit (ex. à partir d'une tâche).

### Notion (API officielle, optionnel)
- Sync lecture/écriture d'une DB Notion existante (tâches, notes).
- Permet de garder Notion comme source canonique pour certains usages tout en affichant tout dans Cockpit.

### Discord (bot ou self-bot)
- Lecture DMs perso + canaux configurés.
- Insertion dans `messages` pour vue unifiée.
- Self-bot contre les TOS officiels → usage purement perso, à ses risques.

### WhatsApp (best-effort, fragile)
- Via `whatsapp-web.js` (lib non-officielle, pilote une session web).
- À activer manuellement, peut nécessiter de re-scanner le QR code régulièrement.

### LinkedIn (lien uniquement)
- Pas d'API messagerie publique propre. Cockpit affiche un lien raccourci vers la web app.

### Instagram (lien uniquement)
- API Graph officielle réservée aux comptes Pro/Business + app Meta validée + webhook public. Libs non-off (`instagram-private-api`) bannissent vite. Cockpit affiche un lien raccourci vers la web app.

### Brevo (newsletter, optionnel)
- Synchronisation des contacts vers les listes Brevo via leur API.
- À implémenter quand le besoin de newsletter clients se concrétise.

### Vaultwarden + Bitwarden CLI (`bw serve`)
- Vaultwarden auto-hébergé en parallèle du Cockpit (autre service Docker).
- `bw` CLI lancé en mode `bw serve` sur le serveur, expose une API REST locale (port `8087` par défaut, non exposé publiquement).
- Cockpit appelle cette API pour lire le coffre.
- L'utilisateur déverrouille le coffre avec sa master password depuis l'UI Cockpit (la mdp transite par le backend Cockpit pour relayer à `bw unlock` — accepté comme compromis pour la simplicité, voir section 7).

---

## 5. Architecture backend

Modèle 3 couches strictes (inchangé) :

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
- Audit log écrit explicitement dans les services aux points sensibles.

### Auth flow (email + mdp)
1. `POST /api/auth/login` → vérification argon2 + création session.
2. `POST /api/auth/logout` → destruction session.
3. `GET /api/auth/me` → utilisateur courant.
4. `POST /api/auth/change-password` → changement avec vérification de l'ancien mdp.

### Middleware
- `authRequired` (401 si pas de session)
- `requireRole('admin')` (403 si rôle insuffisant — utile si multi-user un jour)
- `validate(schema)` (400 si zod fail)
- `errorHandler` (catch-all, log + JSON propre)
- `requestLogger` (Pino + req id)
- `rateLimiter` sur les routes auth

---

## 6. Fonctionnalités

### CRUD complet
Sur toutes les tables, avec soft-delete (`actif = false`) plutôt que `DELETE` physique.

### Dashboard d'accueil
Widgets configurables : tâches du jour, prochains événements calendrier, derniers messages reçus, contacts récemment vus, raccourcis vers documents épinglés.

### Vues métier
- Contacts actifs (par défaut)
- Tâches à faire / en retard / faites aujourd'hui
- Interactions récentes
- Contacts sans suivi depuis 6 mois
- Vues par projet (contacts, organisations, interactions, tâches, templates)

### Déduplication contacts/orgs
- Avant création contact : match email (case-insensitive) OU (nom + organisation).
- Avant création organisation : match nom normalisé OU site_web.
- En cas de match, l'UI propose : utiliser l'existant / fusionner / forcer la création.

### Jobs automatisés (cibles)
1. **Sync inbox Gmail** (toutes les N minutes) : pull des nouveaux messages, insertion dans `messages` + `interactions` si match contact connu.
2. **Sync Google Calendar** (toutes les N minutes) : refresh `evenements_externes`.
3. **Sync Discord** (websocket persistant ou polling) : insertion DMs dans `messages`.
4. **Génération tâche depuis interaction** : si `interactions.suite_a_donner` non vide ET `tache_generee = false` → crée une `tache`.
5. **Alerte tâches en retard** (chaque matin) : notification interne / mail récap.

---

## 7. Sécurité

- **Sessions httpOnly + Secure + SameSite=Lax**, stockées en Postgres.
- **CSRF** : protection via SameSite=Lax + vérification d'origine.
- **Helmet** activé en prod.
- **Rate limiting** sur les routes `/api/auth/*` (login, change-password).
- **Mots de passe utilisateur** : hash argon2id (paramètres OWASP recommandés).
- **Secrets** validés au démarrage via Zod (`env.ts`). Plante immédiatement si une env var critique manque.
- **Tokens OAuth (Gmail/Calendar/Notion)** chiffrés AES-256-GCM en DB, clé dérivée de `TOKEN_ENCRYPTION_KEY`.
- **Vaultwarden** : Cockpit voit la master password au moment du déverrouillage. Compromis assumé : si le serveur Cockpit est compromis, le coffre l'est aussi pendant les sessions actives. Mitigation : auto-lock court côté Cockpit, logs d'accès, et tu peux toujours utiliser l'app Bitwarden officielle en parallèle pour les opérations sensibles.
- **Audit log** : trace toute action sensible avec acteur, IP, user-agent, payload (diff).
- **HTTPS obligatoire en prod** via reverse proxy (Caddy / Traefik) avec Let's Encrypt auto-renew.
- **Backups** : pg_dump cron quotidien + rotation 30 jours, volume documents inclus.

---

## 8. Roadmap d'implémentation

### Phase A — Cadrage & rebrand
- [x] Réécriture PROJET.md / README.md pour le nouveau scope
- [x] Rename docker-compose (container + DB → `cockpit`)
- [x] Rename packages npm (`backend`, `frontend`)
- [ ] *(manuel)* Mettre à jour `backend/.env` perso pour pointer la nouvelle DB

### Phase B — Auth user/mdp
- [x] Migration `1747700500000_user_password.ts` : ajout colonne `mot_de_passe_hash` sur `users` (`google_sub` conservé pour les intégrations)
- [x] Remplacer routes `/api/auth/google*` par `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/change-password`
- [x] Bootstrap : création auto du premier user au démarrage depuis `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` / `ADMIN_BOOTSTRAP_NAME`
- [x] Google OAuth déplacé en `/api/integrations/google/{connect,callback,status,disconnect}` (auth requis)
- [x] Supprimer `ALLOWED_EMAIL_DOMAINS`
- [x] Frontend : page login user/mdp à la place du bouton Google SSO, hooks `useLogin` / `useChangePassword`

### Phase C — Refonte schéma DB
- [x] Reset complet : suppression des 6 migrations héritées + nouvelle migration unique `1747800000000_init_cockpit.ts`
- [x] Enums génériciques multi-domaine : `role_contact_projet`, `type_organisation`, `statut_contact` simplifié, nouveau `categorie_contact` (pro/ami/famille/gaming/autre)
- [x] `actions` → `taches` : Notion-like avec `description` markdown + `parent_tache` (sous-tâches), `type_tache`/`statut_tache` enums recentrés
- [x] Drop : `evenements_equipe`, `mailing_segments`, `contacts_mailing`, `entity_schemas`, `custom_fields`, custom_data sur toutes les entités, formulaire public Atelier 21
- [x] `interactions.action_generee` → `tache_generee`, `evenements.objectif_atelier21` → `objectif`
- [x] Adapter domains / repositories / services / schemas / routes / jobs / scheduler côté backend
- [x] Vues recentrées : `taches-cette-semaine` / `taches-en-retard` / `par-categorie/:categorie`
- [ ] *(à introduire dans une migration future, phase E)* `oauth_tokens` séparé, `documents`, `notes`, `evenements_externes`, `messages`

### Phase D — Frontend rewire
- [ ] Vider les pages spécifiques Atelier 21 (dashboard, vues métier presse/financeurs)
- [ ] Reconstruire dashboard perso (widgets)
- [ ] Pages : Tâches (Notion-like), Documents, Notes, Inbox unifiée
- [ ] Rebrand visuel (titre, favicon, logo léger)

### Phase E — Intégrations
- [ ] E1 : Gmail inbox sync (lecture + insertion dans `messages`)
- [ ] E2 : Google Calendar sync
- [ ] E3 : Notion API (lecture DB de tâches)
- [ ] E4 : Discord bot (DMs + canaux)
- [ ] E5 : Vaultwarden via `bw serve` (déverrouillage + lecture)
- [ ] E6 : WhatsApp via `whatsapp-web.js` (optionnel, à activer si besoin)
- [ ] E7 : Brevo (newsletter, à activer si besoin)

### Phase F — Déploiement & opérations
- [ ] Docker Compose prod (Cockpit + Postgres + Vaultwarden + `bw serve` + Caddy/Traefik)
- [ ] Domaine + HTTPS Let's Encrypt
- [ ] Backups pg_dump cron + rotation
- [ ] Monitoring : logs Pino + healthcheck endpoint
- [ ] Documentation déploiement

---

## 9. Points ouverts à trancher

- [ ] Stockage documents : disque local du VPS vs S3-compatible (MinIO auto-hébergé, ou un bucket externe Backblaze B2).
- [ ] Discord : bot officiel (propre, mais ne voit que les serveurs où tu l'invites) vs self-bot (voit tous tes DMs, contre TOS).
- [ ] Vaultwarden : auto-lock après combien de temps d'inactivité ? (15 min ? 1h ?)
- [ ] Sauvegardes : pg_dump cron simple vs outil dédié (barman, pgbackrest) ; backup off-site (Backblaze B2 ?).
- [ ] Reverse proxy : Caddy (config simple, auto-HTTPS) vs Traefik (plus puissant, plus verbeux).
- [ ] Notification mobile : pour les rappels de tâches en retard / nouveaux messages — PWA push, email, ntfy.sh ?
- [ ] Mono-user strict ou multi-user prêt pour invités ponctuels (ex. comptable qui consulte les docs) ?

---

## 10. Historique des décisions

| Date | Décision | Motif |
|---|---|---|
| 2026-05-20 | Stack TS/Express/Postgres/node-pg-migrate retenue *(héritage Atelier 21)* | Maintenabilité long terme |
| 2026-05-20 | Pino + table `audit_log` | Sépare log technique et traçabilité métier |
| 2026-05-20 | TanStack Query côté front | Cache/fetch déclaratif sur app data-heavy |
| 2026-05-20 | `snake_case` DB / `camelCase` JS | Idiomatique des deux côtés, mapping en repository |
| 2026-05-21 | Gmail envoi au nom de chaque user, refresh token chiffré AES-256-GCM | Transparence destinataire + sécurité |
| 2026-05-21 | **Pivot du projet : CRM Atelier 21 → Cockpit (utilitaire perso freelance)** | Scope perso, auto-hébergé multi-device, base technique CRM réutilisée |
| 2026-05-21 | Auth email + mot de passe (argon2id) à la place de Google SSO | Multi-device sans dépendre d'un compte Google ; Google OAuth conservé pour les intégrations seulement |
| 2026-05-21 | Sendy abandonné, Brevo prévu en remplacement | Sendy trop lourd pour du perso (VPS dédié + SES), Brevo a un free tier |
| 2026-05-21 | Fusion `actions` + tâches Notion-like en table `taches` | Un seul concept flexible (titre/description markdown/checkbox/échéance optionnelle) |
| 2026-05-21 | Vaultwarden auto-hébergé + intégration via `bw serve` CLI | Sécurité éprouvée, intégration profonde dans Cockpit, compromis sur master password assumé |
| 2026-05-21 | LinkedIn = lien raccourci uniquement, WhatsApp = best-effort via lib non-off | Pas d'API publique propre, pas la peine de surinvestir |
