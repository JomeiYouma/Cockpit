import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env';

/** Absolute storage directory for documents. Created when the module loads. */
export const DOCUMENTS_DIR = path.resolve(process.cwd(), env.UPLOAD_DIR, 'documents');
fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });

/**
 * Fixes the encoding of the original file name: multer decodes it as latin1,
 * which breaks accented characters, so it is reinterpreted as UTF-8.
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
 * Resolves the absolute path of a stored document, making sure it stays
 * inside DOCUMENTS_DIR (path traversal protection).
 */
export function resolveDocumentPath(cheminStockage: string): string {
  const resolved = path.resolve(DOCUMENTS_DIR, cheminStockage);
  if (!resolved.startsWith(DOCUMENTS_DIR)) {
    throw new Error('Invalid document path');
  }
  return resolved;
}
