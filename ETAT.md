_2026-05-25_

# État du projet Cockpit

> Snapshot du code à un instant T — comparé à la spec [PROJET.md](PROJET.md). Mis à jour ponctuellement, pas un plan vivant : pour les décisions futures, voir PROJET.md §8 (roadmap) et §9 (points ouverts).

## 1. Vue d'ensemble

Cockpit est en **production sur un VPS** (compose prod déjà rédigé : [docker-compose.prod.yml](docker-compose.prod.yml) + Caddy). Le pivot CRM Atelier 21 → utilitaire perso freelance (2026-05-21) est consommé : auth user/mdp, schéma DB recentré, dashboards perso, intégrations multi-comptes.

**Stack effective** identique à PROJET.md §2 (TS/Express/Postgres 16/Vite/React 18/TanStack Query/Tailwind/node-cron/Pino). 15 migrations cumulées, monolithe SPA + API REST sur cookies session.

## 2. Avancement par phase (vs roadmap PROJET.md §8)

| Phase | Statut | Notes |
|---|---|---|
| A. Cadrage & rebrand | ✅ Fait | Docker, packages, README et PROJET.md à jour. |
| B. Auth user/mdp | ✅ Fait | argon2id, bootstrap, change-password, /api/integrations/google/* déplacé. |
| C. Refonte schéma DB | ✅ Fait | Init unique `1747800000000_init_cockpit.ts` puis 14 migrations incrémentales. |
| D. Frontend rewire | ✅ Fait | Dashboard perso, pages Tâches/Notes/Documents/Inbox unifiée câblées. |
| E. Intégrations | 🟡 6/7 | Gmail ✅, Calendar ✅ (live, pas de cache), Notion ✅, Discord ✅ (bot + selfbot), Vault ✅, WhatsApp ✅, Brevo ✅. |
| F. Déploiement | ✅ Fait | Compose prod + Caddy + backup script (`backupDb` cron). Doc [DEPLOIEMENT.md](DEPLOIEMENT.md). |

## 3. Schéma DB en place

**15 migrations**, ordre chronologique :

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
```

**Tables présentes mais sous-exploitées** (cf. audit fonctionnel du 25/05) :
- `interactions.documents_envoyes` — SELECT en SQL, jamais éditée ni affichée en UI
- `contacts.consentement_mailing` / `date_consentement` / `origine_consentement` — paradoxal vu la page Newsletter Brevo
- `contacts.dernier_contact_date` / `prochaine_action_date` — jamais peuplées par job
- `evenements.nombre_contacts_generes` — jamais incrémentée
- `templates_emails.signature_type` / `piece_jointe_reference` — orphelines
- `taches.parent_tache` — pas d'UI pour les sous-tâches
- `interactions.origine_email` — enum défini mais jamais set par `gmailInboxService`

**Manquant vs roadmap PROJET.md §3** :
- `evenements_externes` (cache Google Calendar) → chaque chargement appelle Google live. Cause directe de la lenteur d'affichage du calendrier.

## 4. Jobs cron actifs

Tous dans `backend/src/jobs/scheduler.ts` :

| Job | Cron | Rôle |
|---|---|---|
| `genererTaches` | `*/5 * * * *`* | Filet pour la création sync déjà faite par interactionService (anciennement 1 min — divisé par 5 après audit). |
| `syncInboxes` | `*/2 * * * *` | Gmail + IMAP. |
| `syncNotion` | `*/15 * * * *` | Sync read-only DB Notion. |
| `syncWhatsapp` | `*/10 * * * *` | Sync chats suivis. |
| `digestQuotidien` | `0 7 * * *` | Notification récap matinale. |
| `alerteRetard` | `0 8 * * 1` | Mail récap tâches en retard (lundi). |
| `backupDb` | `0 3 * * *` | `pg_dump` rotation. |

\* après quick-win post-audit, anciennement chaque minute.

## 5. Qualité de code

Mesures sur le repo complet (audit du 25/05) :

| Indicateur | Valeur |
|---|---|
| Fichiers > 400 lignes | 8 |
| `any` réels | 0 |
| `as unknown as` | ~85 (concentrés dans les routes) |
| `console.*` (back + front) | 0 |
| `logger.*` backend | 75 (Pino partout) |
| `throw new Error(...)` au lieu d'`AppError` | 22 |
| TODO / FIXME / HACK | 0 |
| Repos avec `fieldMap` UPDATE dupliqué | 12 |
| SQL hors `repositories/` | 6 fichiers |

**Verdict global** : solide. Couches 3-tier (route → service → repository) respectées à ~95 %, type safety quasi parfaite, logging cohérent, sécurité auth correcte (argon2id OWASP 2024, rate-limit, Helmet CSP, secrets Zod-validés).

## 6. Dette identifiée (par priorité)

🔴 **Critiques**
- `services/interactionAutoLinkService.ts` viole la règle "tout SQL dans un repository" — fait des `INSERT INTO taches` et `UPDATE contacts/interactions` bruts. Dette introduite intentionnellement (helper transactionnel) à reverser.
- `routes/search.ts` : 7 SELECT directs hors repo.

🟡 **Améliorations**
- 22× `throw new Error(...)` dans les repositories (cas "INSERT renvoie 0 ligne") devraient être `InternalError`.
- 12 repositories dupliquent le pattern `fieldMap` UPDATE (~350 lignes copiées). Helper `buildUpdate` mutualiserait.
- ~70 `as unknown as` dans les routes — symptôme d'un middleware `validate()` qui ne propage pas le type Zod.
- 4 pickers (`ContactPicker/OrganisationPicker/ProjetPicker/TachePicker`) quasi identiques → composant générique possible.
- Pages obèses : `InboxPage` (1067 l.), `NotesPage` (563), `CalendrierPage` (548), `VuesPage` (500), `ComptesPage` (479).
- N+1 latents : `gmailInboxService.syncAccount` (résolution contact par email en boucle), `alerteTachesRetard` (`userRepository.findById` en boucle).

🟢 **Points forts**
- Hiérarchie d'erreurs `AppError` + `errorHandler` + `mapPgError` propres.
- Logging Pino partout backend, **0 `console.*`**.
- Validation Zod systématique sur env + routes.
- Aucun SQL injection trouvée (interpolations = identifiants constants ou paramètres `$N`).
- Hooks React clean, queries TanStack avec `placeholderData` / `staleTime` aux bons endroits.

## 7. Lenteurs UX connues

| Symptôme | Cause | Statut |
|---|---|---|
| Calendrier blanc 2-5 s | Appel Google Calendar live à chaque chargement | Atténué : grille rendue immédiate + pastilles progressives + indicateur sync. Fix définitif = table `evenements_externes`. |
| Dashboard idem | Idem (calendarApi + Gmail) | Atténué : KPIs Cockpit immédiats, KPI Google/Gmail s'incrémentent avec un `…`. |

## 8. Sécurité

Conforme PROJET.md §7 :
- Sessions httpOnly + Secure + SameSite=Lax, store Postgres.
- argon2id avec params OWASP 2024.
- Rate-limit séparé `/api/auth/*` (50/15 min) vs API (300/min).
- Helmet activé prod, CSP stricte.
- Tokens OAuth chiffrés AES-256-GCM (`TOKEN_ENCRYPTION_KEY` validée Zod au démarrage).
- Audit log explicite dans les services pour toutes les actions sensibles.

Vaultwarden : compromis assumé sur master password (cf. PROJET.md §7) — Cockpit voit la mdp au moment du `bw unlock`. Auto-lock court côté Cockpit recommandé (non implémenté à ce jour).

## 9. Points ouverts non tranchés

Reprend PROJET.md §9 — toujours en attente :
- Stockage documents : disque VPS vs S3-compatible
- Discord : bot officiel vs self-bot (les deux modes existent côté code, à arbitrer)
- Vaultwarden auto-lock : durée
- Backups : pg_dump simple vs barman/pgbackrest + off-site
- Reverse proxy : Caddy vs Traefik (Caddy retenu en prod)
- Notification mobile pour rappels
- Mono-user strict vs multi-user prêt pour invités

## 10. Prochaines étapes recommandées

Par ordre d'impact / coût :

1. **Cache Google Calendar** (`evenements_externes`) — règle la lenteur calendrier
2. **Refondre `interactionAutoLinkService`** via les repositories existants
3. **Helper `buildUpdate`** dans `db/client.ts` + refacto des 12 repos
4. **Helper `validate.body<T>()`** typé pour éliminer les `as unknown as`
5. **Découper `InboxPage`** (1067 l.) en sous-fichiers
6. **`<EntityPicker>` générique** pour fusionner les 4 pickers
7. **Compléter cycle newsletter** : exposer `consentement_mailing` côté UI (paradoxe Brevo)
8. **Activer `interactions.origine_email`** dans `gmailInboxService`
