import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env';

/** Répertoire absolu de stockage des documents. Créé au chargement du module. */
export const DOCUMENTS_DIR = path.resolve(process.cwd(), env.UPLOAD_DIR, 'documents');
fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });

/**
 * Corrige l'encodage du nom de fichier original : multer le décode en latin1,
 * ce qui casse les accents — on le réinterprète en UTF-8.
 */
export function decodeOriginalName(name: string): string {
  return Buffer.from(name, 'latin1').toString('utf8');
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DOCUMENTS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 20);
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});

export const documentUpload = multer({
  storage,
  limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024 },
});

/**
 * Résout le chemin absolu d'un document stocké, en garantissant qu'il reste
 * dans DOCUMENTS_DIR (anti path traversal).
 */
export function resolveDocumentPath(cheminStockage: string): string {
  const resolved = path.resolve(DOCUMENTS_DIR, cheminStockage);
  if (!resolved.startsWith(DOCUMENTS_DIR)) {
    throw new Error('Chemin de document invalide');
  }
  return resolved;
}
