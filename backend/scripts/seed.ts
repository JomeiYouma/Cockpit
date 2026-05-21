import { pool, closePool } from '../src/config/db';
import { logger } from '../src/config/logger';

interface ProjetSeed {
  nom_projet: string;
  code_projet: string;
  description_courte: string;
}

const projets: ProjetSeed[] = [
  {
    nom_projet: 'Paléo-énergétique',
    code_projet: 'paleo-energetique',
    description_courte: "Reconstitution et étude des usages énergétiques pré-industriels.",
  },
  {
    nom_projet: 'SolarSoundSystem',
    code_projet: 'solar-sound-system',
    description_courte: "Sound systems solaires nomades pour événements culturels low-tech.",
  },
  {
    nom_projet: 'Académie 21',
    code_projet: 'academie-21',
    description_courte: "Programme de formation aux savoirs et savoir-faire low-tech.",
  },
  {
    nom_projet: 'RegenBox',
    code_projet: 'regenbox',
    description_courte: "Régénération de piles alcalines, outils open-source.",
  },
  {
    nom_projet: 'Rétrofutur Museum',
    code_projet: 'retrofutur-museum',
    description_courte: "Musée itinérant des futurs énergétiques alternatifs.",
  },
  {
    nom_projet: 'Solidarité Énergétique',
    code_projet: 'solidarite-energ',
    description_courte: "Accompagnement de publics en précarité énergétique.",
  },
];

async function seed(): Promise<void> {
  logger.info("Démarrage du seed des projets Atelier 21…");

  for (const p of projets) {
    const res = await pool.query(
      `INSERT INTO projets (nom_projet, code_projet, description_courte, actif)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (code_projet) DO UPDATE
         SET nom_projet = EXCLUDED.nom_projet,
             description_courte = EXCLUDED.description_courte
       RETURNING id_projet, code_projet, (xmax = 0) AS inserted`,
      [p.nom_projet, p.code_projet, p.description_courte],
    );
    const row = res.rows[0];
    logger.info(
      { id: row.id_projet, code: row.code_projet, inserted: row.inserted },
      row.inserted ? 'Projet créé' : 'Projet déjà présent (mis à jour)',
    );
  }

  logger.info('Seed terminé.');
}

seed()
  .catch((err) => {
    logger.error({ err }, 'Échec du seed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
