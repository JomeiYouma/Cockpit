/**
 * Seed de données de démonstration pour le CRM Atelier 21.
 *
 * Usage :
 *   npm run seed:demo            # ajoute les données si pas déjà présentes
 *   npm run seed:demo:reset      # purge les données seed_demo puis re-seed
 *
 * Identification : tous les enregistrements créés portent le marqueur
 * `seed_demo` dans `source_initiale` (contacts) ou un suffixe `[seed_demo]`
 * dans un champ texte libre (orgs.notes, interactions.documents_envoyes,
 * actions.description_action, evenements.bilan_rapide, segments.description).
 * Cela permet le --reset propre sans toucher aux données réelles.
 */
import { pool, closePool } from '../src/config/db';
import { logger } from '../src/config/logger';

const MARKER = '[seed_demo]';

interface Ctx {
  userIds: number[];
  projetIds: Record<string, number>;
  orgIds: number[];
  contactIds: number[];
  segmentIds: number[];
  evenementIds: number[];
  interactionIds: number[];
}

// --- Données de référence ---------------------------------------------------

const ORGS: Array<{
  nom: string;
  type: string;
  ville: string;
  pays: string;
  site?: string;
  description?: string;
}> = [
  { nom: 'Université Bretagne Sud', type: 'universite_ecole', ville: 'Lorient', pays: 'France', site: 'https://www.univ-ubs.fr' },
  { nom: 'Low-tech Lab', type: 'association', ville: 'Concarneau', pays: 'France', site: 'https://lowtechlab.org' },
  { nom: 'Ademe', type: 'etablissement_public', ville: 'Angers', pays: 'France', site: 'https://www.ademe.fr' },
  { nom: 'Région Bretagne', type: 'collectivite', ville: 'Rennes', pays: 'France' },
  { nom: 'CNRS — IRISA', type: 'laboratoire', ville: 'Rennes', pays: 'France' },
  { nom: 'Festival Solidays', type: 'festival_lieu_culturel', ville: 'Paris', pays: 'France' },
  { nom: 'Reporterre', type: 'media', ville: 'Paris', pays: 'France', site: 'https://reporterre.net' },
  { nom: 'Fondation de France', type: 'fondation', ville: 'Paris', pays: 'France' },
  { nom: 'Ville de Lorient', type: 'collectivite', ville: 'Lorient', pays: 'France' },
  { nom: 'Trans Musicales', type: 'festival_lieu_culturel', ville: 'Rennes', pays: 'France' },
  { nom: 'Mediapart', type: 'media', ville: 'Paris', pays: 'France' },
  { nom: 'École Centrale Nantes', type: 'universite_ecole', ville: 'Nantes', pays: 'France' },
  { nom: 'Réseau Sortir du Nucléaire', type: 'reseau', ville: 'Lyon', pays: 'France' },
  { nom: 'Coopérative Enercoop', type: 'entreprise', ville: 'Paris', pays: 'France' },
  { nom: 'CCAS Lorient', type: 'collectivite', ville: 'Lorient', pays: 'France' },
  { nom: 'La Petite Rockette', type: 'association', ville: 'Paris', pays: 'France' },
  { nom: 'Hello Tomorrow', type: 'association', ville: 'Paris', pays: 'France' },
  { nom: 'Telerama', type: 'media', ville: 'Paris', pays: 'France' },
  { nom: 'Région Pays de la Loire', type: 'collectivite', ville: 'Nantes', pays: 'France' },
  { nom: 'Université de Nantes', type: 'universite_ecole', ville: 'Nantes', pays: 'France' },
  { nom: 'Fab City Grand Paris', type: 'association', ville: 'Paris', pays: 'France' },
  { nom: 'INRIA', type: 'laboratoire', ville: 'Rennes', pays: 'France' },
  { nom: 'Festival Astropolis', type: 'festival_lieu_culturel', ville: 'Brest', pays: 'France' },
  { nom: 'Caisse des Dépôts', type: 'etablissement_public', ville: 'Paris', pays: 'France' },
  { nom: 'Le Monde — La Matinale', type: 'media', ville: 'Paris', pays: 'France' },
  { nom: 'Fondation Daniel et Nina Carasso', type: 'fondation', ville: 'Paris', pays: 'France' },
  { nom: 'ENSCI — Les Ateliers', type: 'universite_ecole', ville: 'Paris', pays: 'France' },
  { nom: 'Collectif Bam', type: 'association', ville: 'Strasbourg', pays: 'France' },
];

const PRENOMS = [
  'Camille', 'Léa', 'Lucie', 'Marie', 'Anaïs', 'Julie', 'Sophie', 'Emma',
  'Théo', 'Hugo', 'Antoine', 'Pierre', 'Lucas', 'Maxime', 'Romain', 'Nicolas',
  'Sarah', 'Manon', 'Clara', 'Inès', 'Yann', 'Mathieu', 'Vincent', 'Jérôme',
  'Élodie', 'Pauline', 'Margaux', 'Chloé', 'Baptiste', 'Florian',
];
const NOMS = [
  'Martin', 'Bernard', 'Thomas', 'Petit', 'Robert', 'Richard', 'Durand', 'Dubois',
  'Moreau', 'Laurent', 'Simon', 'Michel', 'Lefèvre', 'Leroy', 'Roux', 'David',
  'Bertrand', 'Morel', 'Fournier', 'Girard', 'Bonnet', 'Dupont', 'Lambert', 'Fontaine',
  'Rousseau', 'Vincent', 'Muller', 'Lefèbvre', 'Faure', 'André',
];
const FONCTIONS = [
  'Chargée de mission partenariats', 'Directeur RSE', 'Responsable communication',
  'Chercheuse', 'Coordinateur de projet', 'Directrice générale', 'Programmateur',
  'Journaliste', 'Chef de projet', 'Responsable mécénat', 'Animatrice territoriale',
  'Doctorante', 'Maître de conférences', 'Élue déléguée transition', 'Producteur',
];
const STATUTS_CONTACT = [
  'nouveau', 'a_qualifier', 'qualifie', 'partenaire_en_discussion', 'partenaire_actif',
  'client_commanditaire', 'financeur', 'presse', 'chercheur', 'intervenant', 'alumni',
] as const;
const NIVEAUX_RELATION = ['froid', 'tiede', 'chaud', 'strategique'] as const;

const PROJET_CODES = [
  'paleo-energetique', 'solar-sound-system', 'academie-21',
  'regenbox', 'retrofutur-museum', 'solidarite-energ',
];

const ROLES_PROJET = [
  'partenaire_potentiel', 'partenaire_actif', 'prescripteur', 'commanditaire',
  'financeur', 'intervenant', 'chercheur', 'participant', 'presse', 'diffuseur',
] as const;

const TYPES_RELATION_ORG = [
  'partenaire', 'financeur', 'lieu_accueil', 'client', 'commanditaire',
  'partenaire_scientifique', 'diffuseur', 'sponsor', 'presse', 'reseau',
] as const;

const TYPES_INTERACTION = [
  'rencontre_evenement', 'mail_envoye', 'mail_recu', 'appel', 'visio',
  'reunion_physique', 'envoi_dossier', 'relance', 'proposition', 'atelier',
] as const;

const TYPES_ACTION = [
  'envoyer_documentation', 'relancer', 'proposer_visio', 'envoyer_devis',
  'envoyer_convention', 'transmettre_cr', 'demander_retour', 'ajouter_newsletter',
  'planifier_reunion', 'mise_en_relation',
] as const;

// --- Utilitaires aléatoires -------------------------------------------------

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}
function pickN<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr];
  const result: T[] = [];
  for (let i = 0; i < n && copy.length; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(idx, 1)[0]!);
  }
  return result;
}
function chance(p: number): boolean {
  return Math.random() < p;
}
function daysAgo(d: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - d);
  return date;
}
function dateFromDaysAgo(d: number): string {
  return daysAgo(d).toISOString().slice(0, 10);
}
function tsFromDaysAgo(d: number): string {
  return daysAgo(d).toISOString();
}
function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// --- Reset ------------------------------------------------------------------

async function reset(): Promise<void> {
  logger.info('Suppression des données seed_demo existantes…');
  // Ordre : tables enfants puis parents (les FK ON DELETE CASCADE des contacts
  // s'occupent de contacts_projets / contacts_mailing).
  await pool.query(`DELETE FROM actions          WHERE description_action ILIKE $1`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM interactions     WHERE documents_envoyes  ILIKE $1`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM evenements_equipe WHERE evenement IN (SELECT id_evenement FROM evenements WHERE bilan_rapide ILIKE $1)`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM evenements       WHERE bilan_rapide       ILIKE $1`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM contacts_mailing WHERE segment IN (SELECT id_segment FROM mailing_segments WHERE description ILIKE $1)`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM mailing_segments WHERE description        ILIKE $1`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM contacts         WHERE source_initiale = 'seed_demo'`);
  await pool.query(`DELETE FROM organisations_projets WHERE organisation IN (SELECT id_organisation FROM organisations WHERE notes ILIKE $1)`, [`%${MARKER}%`]);
  await pool.query(`DELETE FROM organisations    WHERE notes              ILIKE $1`, [`%${MARKER}%`]);
  logger.info('Données seed_demo purgées.');
}

// --- Seed steps -------------------------------------------------------------

async function loadCtx(): Promise<Ctx> {
  const usersRes = await pool.query(`SELECT id_user FROM users WHERE actif = TRUE ORDER BY id_user`);
  const userIds = usersRes.rows.map((r) => r.id_user as number);
  if (userIds.length === 0) {
    throw new Error('Aucun utilisateur actif en base — connecte-toi au moins une fois pour créer ton user.');
  }
  const projetsRes = await pool.query(
    `SELECT id_projet, code_projet FROM projets WHERE code_projet = ANY($1::text[])`,
    [PROJET_CODES],
  );
  const projetIds: Record<string, number> = {};
  for (const row of projetsRes.rows) projetIds[row.code_projet] = row.id_projet;
  for (const code of PROJET_CODES) {
    if (!projetIds[code]) throw new Error(`Projet manquant: ${code} — lance d'abord npm run seed`);
  }
  return { userIds, projetIds, orgIds: [], contactIds: [], segmentIds: [], evenementIds: [], interactionIds: [] };
}

async function seedOrganisations(ctx: Ctx): Promise<void> {
  for (const o of ORGS) {
    const referent = chance(0.7) ? pick(ctx.userIds) : null;
    const res = await pool.query(
      `INSERT INTO organisations
         (nom_organisation, type_organisation, site_web, ville, pays, description,
          statut_relation, referent_interne, notes, actif)
       VALUES ($1, $2::type_organisation, $3, $4, $5, $6, $7, $8, $9, TRUE)
       RETURNING id_organisation`,
      [
        o.nom, o.type, o.site ?? null, o.ville, o.pays,
        o.description ?? null,
        chance(0.5) ? pick(['prospect', 'contact_etabli', 'partenaire_actif']) : null,
        referent,
        `${MARKER} Org de démonstration, type ${o.type}.`,
      ],
    );
    ctx.orgIds.push(res.rows[0].id_organisation);
  }
  logger.info(`${ctx.orgIds.length} organisations créées.`);
}

async function seedContacts(ctx: Ctx): Promise<void> {
  const usedEmails = new Set<string>();
  const usedDomains = new Map<number, string>(); // orgId → domain slug
  for (const orgId of ctx.orgIds) {
    const orgNameRes = await pool.query(`SELECT nom_organisation FROM organisations WHERE id_organisation = $1`, [orgId]);
    usedDomains.set(orgId, slug(orgNameRes.rows[0].nom_organisation).slice(0, 20) || `org${orgId}`);
  }

  const target = 55;
  for (let i = 0; i < target; i++) {
    const prenom = pick(PRENOMS);
    const nom = pick(NOMS);
    const orgId = chance(0.85) ? pick(ctx.orgIds) : null;
    const domain = orgId ? usedDomains.get(orgId) : 'free';
    let email = `${slug(prenom)}.${slug(nom)}@${domain}.org`;
    let n = 1;
    while (usedEmails.has(email)) {
      email = `${slug(prenom)}.${slug(nom)}${n}@${domain}.org`;
      n++;
    }
    usedEmails.add(email);

    const statut = pick(STATUTS_CONTACT);
    const niveau = chance(0.7) ? pick(NIVEAUX_RELATION) : null;
    const proprio = chance(0.8) ? pick(ctx.userIds) : null;
    const consent = chance(0.6);

    const res = await pool.query(
      `INSERT INTO contacts
         (prenom, nom, email_principal, telephone, fonction,
          organisation_principale, statut_contact, niveau_relation,
          proprietaire_interne, source_initiale, consentement_mailing,
          date_consentement, origine_consentement, notes_generales,
          dernier_contact_date, prochaine_action_date, actif)
       VALUES ($1, $2, $3, $4, $5, $6,
               $7::statut_contact, $8::niveau_relation,
               $9, 'seed_demo', $10, $11, $12, $13, $14, $15, TRUE)
       RETURNING id_contact`,
      [
        prenom, nom, email,
        chance(0.4) ? `+33 6 ${Math.floor(10 + Math.random() * 90)} ${Math.floor(10 + Math.random() * 90)} ${Math.floor(10 + Math.random() * 90)} ${Math.floor(10 + Math.random() * 90)}` : null,
        chance(0.7) ? pick(FONCTIONS) : null,
        orgId,
        statut,
        niveau,
        proprio,
        consent,
        consent ? tsFromDaysAgo(Math.floor(Math.random() * 300)) : null,
        consent ? pick(['formulaire_web', 'evenement', 'rencontre_directe']) : null,
        chance(0.3) ? `Contact rencontré lors d'un événement ${pick(['SolarSoundSystem', 'Académie 21', 'Solidays'])}.` : null,
        chance(0.6) ? dateFromDaysAgo(Math.floor(Math.random() * 180)) : null,
        chance(0.3) ? dateFromDaysAgo(-Math.floor(Math.random() * 30)) : null,
      ],
    );
    ctx.contactIds.push(res.rows[0].id_contact);
  }
  logger.info(`${ctx.contactIds.length} contacts créés.`);
}

async function seedContactsProjets(ctx: Ctx): Promise<void> {
  const projetIds = Object.values(ctx.projetIds);
  let count = 0;
  for (const contactId of ctx.contactIds) {
    const nbProjets = chance(0.6) ? 1 : chance(0.5) ? 2 : 0;
    const projets = pickN(projetIds, nbProjets);
    for (const projetId of projets) {
      const role = pick(ROLES_PROJET);
      try {
        await pool.query(
          `INSERT INTO contacts_projets
             (contact, projet, role_dans_projet, niveau_interet, statut_lien, notes)
           VALUES ($1, $2, $3::role_contact_projet, $4::niveau_interet, $5::statut_lien_contact_projet, $6)
           ON CONFLICT (contact, projet, role_dans_projet) DO NOTHING`,
          [
            contactId, projetId, role,
            chance(0.6) ? pick(['faible', 'moyen', 'fort', 'partenaire']) : null,
            chance(0.7) ? pick(['prospect', 'actif', 'inactif']) : null,
            chance(0.2) ? 'Rencontré via le réseau partenaires.' : null,
          ],
        );
        count++;
      } catch (err) {
        // ignore conflicts
      }
    }
  }
  logger.info(`${count} liens contacts↔projets créés.`);
}

async function seedOrgsProjets(ctx: Ctx): Promise<void> {
  const projetIds = Object.values(ctx.projetIds);
  let count = 0;
  for (const orgId of ctx.orgIds) {
    const nb = chance(0.5) ? 1 : chance(0.4) ? 2 : 0;
    for (const projetId of pickN(projetIds, nb)) {
      const type = pick(TYPES_RELATION_ORG);
      try {
        await pool.query(
          `INSERT INTO organisations_projets
             (organisation, projet, type_relation, statut_relation, notes)
           VALUES ($1, $2, $3::type_relation_organisation_projet, $4::statut_relation_organisation_projet, $5)
           ON CONFLICT (organisation, projet, type_relation) DO NOTHING`,
          [
            orgId, projetId, type,
            pick(['prospect', 'contact_etabli', 'partenaire_actif', 'partenaire_inactif']),
            null,
          ],
        );
        count++;
      } catch (err) {
        // ignore
      }
    }
  }
  logger.info(`${count} liens orgs↔projets créés.`);
}

async function seedInteractions(ctx: Ctx): Promise<void> {
  const target = 75;
  for (let i = 0; i < target; i++) {
    const contactId = pick(ctx.contactIds);
    const contactRow = await pool.query(
      `SELECT organisation_principale FROM contacts WHERE id_contact = $1`,
      [contactId],
    );
    const orgId = contactRow.rows[0]?.organisation_principale ?? null;
    const projetId = chance(0.7) ? pick(Object.values(ctx.projetIds)) : null;
    const type = pick(TYPES_INTERACTION);
    const canal = pick(['email', 'telephone', 'visio', 'presentiel']);
    const daysBack = Math.floor(Math.random() * 180);
    const responsable = pick(ctx.userIds);
    const titres: Record<string, string[]> = {
      mail_envoye: ['Envoi dossier de présentation', 'Proposition de collaboration', 'Suivi rencontre'],
      mail_recu: ['Demande d\'info', 'Retour sur notre proposition', 'Invitation événement'],
      appel: ['Point téléphonique', 'Présentation des programmes'],
      visio: ['Visio de cadrage', 'Visio bilan', 'Point d\'avancement'],
      rencontre_evenement: ['Rencontre lors d\'un événement', 'Échange post-conférence'],
      reunion_physique: ['Réunion de travail', 'Atelier collaboratif'],
      envoi_dossier: ['Envoi du dossier complet', 'Transmission documents'],
      relance: ['Relance après dossier', 'Relance demande retour'],
      proposition: ['Proposition de partenariat', 'Proposition d\'intervention'],
      atelier: ['Atelier découverte', 'Atelier formation'],
    };
    const titre = pick(titres[type] ?? ['Échange']);

    const res = await pool.query(
      `INSERT INTO interactions
         (date_interaction, type_interaction, canal,
          contact_principal, organisation_principale, projet_principal,
          titre_interaction, resume, documents_envoyes, suite_a_donner,
          responsable_interne, niveau_priorite, date_echeance_suivi,
          action_generee, origine_email)
       VALUES ($1, $2::type_interaction, $3::canal_interaction,
               $4, $5, $6,
               $7, $8, $9, $10,
               $11, $12::priorite, $13,
               $14, $15::origine_email)
       RETURNING id_interaction`,
      [
        tsFromDaysAgo(daysBack),
        type, canal,
        contactId, orgId, projetId,
        titre,
        chance(0.5) ? 'Échange constructif, à suivre dans les prochaines semaines.' : null,
        `${MARKER}${chance(0.3) ? ' Dossier_v1.pdf' : ''}`,
        chance(0.4) ? pick(['Envoyer convention', 'Relancer dans 2 semaines', 'Planifier visio']) : null,
        responsable,
        chance(0.4) ? pick(['basse', 'moyenne', 'haute']) : null,
        chance(0.3) ? dateFromDaysAgo(-Math.floor(Math.random() * 30)) : null,
        chance(0.3),
        type.startsWith('mail') ? pick(['gmail_manuel', 'gmail_automatise']) : null,
      ],
    );
    ctx.interactionIds.push(res.rows[0].id_interaction);
  }
  logger.info(`${ctx.interactionIds.length} interactions créées.`);
}

async function seedActions(ctx: Ctx): Promise<void> {
  const target = 45;
  let count = 0;
  for (let i = 0; i < target; i++) {
    const contactId = chance(0.8) ? pick(ctx.contactIds) : null;
    const orgId = contactId
      ? (await pool.query(`SELECT organisation_principale FROM contacts WHERE id_contact=$1`, [contactId])).rows[0]?.organisation_principale ?? null
      : pick(ctx.orgIds);
    const projetId = chance(0.7) ? pick(Object.values(ctx.projetIds)) : null;
    const interactionSrc = chance(0.5) ? pick(ctx.interactionIds) : null;
    const type = pick(TYPES_ACTION);
    const statut = chance(0.35) ? 'fait' : chance(0.3) ? 'en_cours' : chance(0.1) ? 'annule' : 'a_faire';
    const echeance = statut === 'fait'
      ? dateFromDaysAgo(Math.floor(Math.random() * 60))
      : dateFromDaysAgo(-Math.floor(Math.random() * 45) + Math.floor(Math.random() * 10));
    const titres: Record<string, string> = {
      envoyer_documentation: 'Envoyer la documentation programme',
      relancer: 'Relancer après dossier',
      proposer_visio: 'Proposer une visio de cadrage',
      envoyer_devis: 'Envoyer le devis',
      envoyer_convention: 'Envoyer la convention de partenariat',
      transmettre_cr: 'Transmettre le compte-rendu',
      demander_retour: 'Demander un retour sur la proposition',
      ajouter_newsletter: 'Ajouter à la newsletter',
      planifier_reunion: 'Planifier une réunion',
      mise_en_relation: 'Mettre en relation avec partenaire',
    };
    await pool.query(
      `INSERT INTO actions
         (titre_action, description_action, type_action, statut_action, priorite,
          contact_associe, organisation_associee, projet_associe,
          interaction_source, responsable,
          date_echeance, date_realisation, commentaire_cloture)
       VALUES ($1, $2, $3::type_action, $4::statut_action, $5::priorite,
               $6, $7, $8, $9, $10,
               $11, $12, $13)`,
      [
        titres[type] ?? 'Action à mener',
        `${MARKER} Action générée pour la démo.`,
        type, statut,
        chance(0.6) ? pick(['basse', 'moyenne', 'haute', 'critique']) : null,
        contactId, orgId, projetId, interactionSrc, pick(ctx.userIds),
        echeance,
        statut === 'fait' ? tsFromDaysAgo(Math.floor(Math.random() * 30)) : null,
        statut === 'fait' ? pick(['Fait', 'Envoyé', 'OK reçu', 'Validé']) : null,
      ],
    );
    count++;
  }
  logger.info(`${count} actions créées.`);
}

async function seedEvenements(ctx: Ctx): Promise<void> {
  const evenements: Array<{ nom: string; type: string; lieu: string; ville: string; daysFromNow: number; projetCode: string }> = [
    { nom: 'Atelier RegenBox @ Lorient', type: 'atelier', lieu: 'Tiers-lieu La Centrale', ville: 'Lorient', daysFromNow: -45, projetCode: 'regenbox' },
    { nom: 'Conférence Paléo-énergétique — Festival Astropolis', type: 'conference', lieu: 'Le Quartz', ville: 'Brest', daysFromNow: -90, projetCode: 'paleo-energetique' },
    { nom: 'SolarSoundSystem @ Solidays', type: 'live', lieu: 'Hippodrome de Longchamp', ville: 'Paris', daysFromNow: -30, projetCode: 'solar-sound-system' },
    { nom: 'Académie 21 — Session printemps', type: 'formation', lieu: 'Atelier 21', ville: 'Lorient', daysFromNow: 25, projetCode: 'academie-21' },
    { nom: 'Rétrofutur Museum — Inauguration', type: 'exposition', lieu: 'Le Carreau du Temple', ville: 'Paris', daysFromNow: 60, projetCode: 'retrofutur-museum' },
    { nom: 'Atelier Solidarité Énergétique — CCAS', type: 'atelier', lieu: 'CCAS Lorient', ville: 'Lorient', daysFromNow: 15, projetCode: 'solidarite-energ' },
    { nom: 'Rencontres partenaires 2026', type: 'rencontre', lieu: 'Atelier 21', ville: 'Lorient', daysFromNow: 90, projetCode: 'paleo-energetique' },
  ];
  for (const e of evenements) {
    const date = dateFromDaysAgo(-e.daysFromNow);
    const passe = e.daysFromNow < 0;
    const res = await pool.query(
      `INSERT INTO evenements
         (nom_evenement, type_evenement, date_debut, date_fin, lieu, ville,
          organisateur, projet_principal, objectif_atelier21,
          documents_a_envoyer, bilan_rapide, nombre_contacts_generes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id_evenement`,
      [
        e.nom, e.type, date, date,
        e.lieu, e.ville,
        'Atelier 21',
        ctx.projetIds[e.projetCode],
        chance(0.7) ? 'Présenter les programmes et identifier de nouveaux partenaires.' : null,
        chance(0.5) ? 'Plaquette générale, dossier programme.' : null,
        passe
          ? `${MARKER} Bilan : ${Math.floor(20 + Math.random() * 80)} participants, ${Math.floor(3 + Math.random() * 12)} contacts qualifiés.`
          : `${MARKER}`,
        passe ? Math.floor(3 + Math.random() * 12) : 0,
      ],
    );
    const evId = res.rows[0].id_evenement;
    ctx.evenementIds.push(evId);
    for (const userId of pickN(ctx.userIds, Math.min(2, ctx.userIds.length))) {
      await pool.query(
        `INSERT INTO evenements_equipe (evenement, user_interne) VALUES ($1, $2)
         ON CONFLICT (evenement, user_interne) DO NOTHING`,
        [evId, userId],
      );
    }
  }
  logger.info(`${ctx.evenementIds.length} événements créés.`);
}

async function seedMailing(ctx: Ctx): Promise<void> {
  const segments = [
    { nom: 'Newsletter générale Atelier 21', type: 'newsletter_generale', listId: 'demo-list-newsletter-generale', desc: 'Newsletter mensuelle envoyée à tous les contacts opt-in.' },
    { nom: 'Programme Académie 21', type: 'programme', listId: 'demo-list-academie-21', desc: 'Audience programme Académie 21 (inscriptions, alumni, intervenants).', projetCode: 'academie-21' },
    { nom: 'Presse & médias', type: 'presse', listId: 'demo-list-presse', desc: 'Diffusion communiqués de presse et invitations événements.' },
  ];
  for (const s of segments) {
    const res = await pool.query(
      `INSERT INTO mailing_segments
         (nom_segment, type_segment, projet_associe, sendy_list_id, description, actif)
       VALUES ($1, $2::type_segment, $3, $4, $5, TRUE)
       ON CONFLICT (sendy_list_id) DO UPDATE SET nom_segment = EXCLUDED.nom_segment
       RETURNING id_segment`,
      [
        s.nom, s.type,
        s.projetCode ? ctx.projetIds[s.projetCode] : null,
        s.listId,
        `${MARKER} ${s.desc}`,
      ],
    );
    ctx.segmentIds.push(res.rows[0].id_segment);
  }
  // Abonner ~50% des contacts consentants à la newsletter générale
  const consentRes = await pool.query(
    `SELECT id_contact, email_principal FROM contacts WHERE source_initiale='seed_demo' AND consentement_mailing=TRUE AND email_principal IS NOT NULL`,
  );
  let count = 0;
  for (const row of consentRes.rows) {
    if (chance(0.5)) {
      await pool.query(
        `INSERT INTO contacts_mailing
           (contact, segment, email_utilise, statut_subscription, source_sync)
         VALUES ($1, $2, $3, $4::statut_subscription, $5)
         ON CONFLICT (contact, segment) DO NOTHING`,
        [
          row.id_contact, ctx.segmentIds[0], row.email_principal,
          chance(0.7) ? 'synchronise' : 'a_synchroniser',
          'seed_demo',
        ],
      );
      count++;
    }
  }
  logger.info(`${ctx.segmentIds.length} segments + ${count} inscriptions newsletter créés.`);
}

// --- Main -------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const doReset = args.includes('--reset');

  logger.info('=== Seed démo CRM Atelier 21 ===');

  if (doReset) {
    await reset();
  } else {
    const existing = await pool.query(
      `SELECT COUNT(*)::int AS n FROM contacts WHERE source_initiale='seed_demo'`,
    );
    if (existing.rows[0].n > 0) {
      logger.warn(
        { count: existing.rows[0].n },
        'Données seed_demo déjà présentes — relance avec --reset pour purger d\'abord.',
      );
      return;
    }
  }

  const ctx = await loadCtx();
  await seedOrganisations(ctx);
  await seedContacts(ctx);
  await seedContactsProjets(ctx);
  await seedOrgsProjets(ctx);
  await seedInteractions(ctx);
  await seedActions(ctx);
  await seedEvenements(ctx);
  await seedMailing(ctx);

  logger.info('=== Seed démo terminé ===');
}

main()
  .catch((err) => {
    logger.error({ err }, 'Échec du seed démo');
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
