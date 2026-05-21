import type { Contact, Organisation, User } from '@/types/api';
import type { CustomField, EntitySchema } from '@/api/schema';

/**
 * Mapping CSV → champ CRM pour les contacts.
 * Centralise auto-detection, validation et préparation des opérations.
 */

// --- Métadonnées sur les champs natifs Contact (juste ceux importables) ---

export type NativeKey =
  | 'idContact'
  | 'prenom'
  | 'nom'
  | 'emailPrincipal'
  | 'emailSecondaire'
  | 'telephone'
  | 'fonction'
  | 'organisationPrincipale'
  | 'statutContact'
  | 'niveauRelation'
  | 'proprietaireInterne'
  | 'sourceInitiale'
  | 'consentementMailing'
  | 'dateConsentement'
  | 'origineConsentement'
  | 'notesGenerales'
  | 'dernierContactDate'
  | 'prochaineActionDate';

interface NativeMeta {
  key: NativeKey;
  label: string;
  type: 'text' | 'email' | 'tel' | 'number' | 'date' | 'boolean' | 'select' | 'ref-org' | 'ref-user';
  options?: readonly string[];
  required?: boolean;
}

export const NATIVE: NativeMeta[] = [
  { key: 'idContact', label: 'ID', type: 'number' },
  { key: 'prenom', label: 'Prénom', type: 'text' },
  { key: 'nom', label: 'Nom', type: 'text' },
  { key: 'emailPrincipal', label: 'Email principal', type: 'email' },
  { key: 'emailSecondaire', label: 'Email secondaire', type: 'email' },
  { key: 'telephone', label: 'Téléphone', type: 'tel' },
  { key: 'fonction', label: 'Fonction', type: 'text' },
  { key: 'organisationPrincipale', label: 'Organisation', type: 'ref-org' },
  {
    key: 'statutContact',
    label: 'Statut',
    type: 'select',
    options: [
      'nouveau',
      'a_qualifier',
      'qualifie',
      'partenaire_en_discussion',
      'partenaire_actif',
      'client_commanditaire',
      'financeur',
      'presse',
      'chercheur',
      'intervenant',
      'alumni',
      'inactif',
    ],
  },
  {
    key: 'niveauRelation',
    label: 'Niveau de relation',
    type: 'select',
    options: ['froid', 'tiede', 'chaud', 'strategique'],
  },
  { key: 'proprietaireInterne', label: 'Propriétaire interne', type: 'ref-user' },
  { key: 'sourceInitiale', label: 'Source initiale', type: 'text' },
  { key: 'consentementMailing', label: 'Consentement mailing', type: 'boolean' },
  { key: 'dateConsentement', label: 'Date consentement', type: 'date' },
  { key: 'origineConsentement', label: 'Origine consentement', type: 'text' },
  { key: 'notesGenerales', label: 'Notes', type: 'text' },
  { key: 'dernierContactDate', label: 'Dernier contact', type: 'date' },
  { key: 'prochaineActionDate', label: 'Prochaine action', type: 'date' },
];

// --- Auto-detection du mapping CSV header → crmKey ---

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export type CrmField =
  | { source: 'native'; key: NativeKey; label: string; meta: NativeMeta }
  | { source: 'custom'; key: string; label: string; field: CustomField };

export function buildCrmFields(schema: EntitySchema | undefined): CrmField[] {
  const overrides = schema?.fieldOverrides ?? {};
  const natives: CrmField[] = NATIVE.map((m) => ({
    source: 'native' as const,
    key: m.key,
    label: overrides[m.key]?.label ?? m.label,
    meta: m,
  }));
  const customs: CrmField[] = (schema?.customFields ?? []).map((cf) => ({
    source: 'custom' as const,
    key: cf.fieldKey,
    label: cf.label,
    field: cf,
  }));
  return [...natives, ...customs];
}

export function autoMatch(header: string, crmFields: CrmField[]): string | null {
  const n = norm(header);
  // Match exact sur label ou key
  for (const f of crmFields) {
    if (norm(f.label) === n || norm(f.key) === n) return f.key;
  }
  // Match partiel (label commence par header ou inverse)
  for (const f of crmFields) {
    const fn = norm(f.label);
    if (fn.startsWith(n) || n.startsWith(fn)) return f.key;
  }
  return null;
}

// --- Validation + coercion des valeurs ---

export interface PreparedField {
  key: string;
  source: 'native' | 'custom';
  value: unknown;
}

export interface PreparedRow {
  rowIndex: number;
  rawValues: Record<string, string>;
  fields: PreparedField[];
  customData: Record<string, unknown>;
  errors: string[];
  // Type d'opération déduit
  operation: 'create' | 'update';
  targetId?: number;
  // Duplicate matché pour création (par email)
  dupContact?: Contact;
}

interface PrepareContext {
  organisations: Organisation[];
  users: User[];
  existingContacts: Contact[];
  crmFields: CrmField[];
}

function coerceValue(meta: CrmField, raw: string, ctx: PrepareContext): { value: unknown; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') return { value: null };

  if (meta.source === 'native') {
    const t = meta.meta.type;
    if (t === 'number') {
      const n = Number(trimmed);
      if (Number.isNaN(n)) return { value: null, error: `"${trimmed}" n'est pas un nombre` };
      return { value: n };
    }
    if (t === 'date') {
      // Accepte 2026-05-21, 21/05/2026, 21-05-2026
      const iso = parseDate(trimmed);
      if (!iso) return { value: null, error: `Date illisible : "${trimmed}"` };
      return { value: iso };
    }
    if (t === 'boolean') {
      const v = trimmed.toLowerCase();
      if (['1', 'oui', 'true', 'yes', 'y', 'o'].includes(v)) return { value: true };
      if (['0', 'non', 'false', 'no', 'n'].includes(v)) return { value: false };
      return { value: null, error: `Booléen illisible : "${trimmed}"` };
    }
    if (t === 'select') {
      const opts = meta.meta.options ?? [];
      if (opts.includes(trimmed)) return { value: trimmed };
      // Tolérance : recherche insensible
      const match = opts.find((o) => o.toLowerCase() === trimmed.toLowerCase());
      if (match) return { value: match };
      return { value: null, error: `"${trimmed}" hors valeurs autorisées (${opts.join(', ')})` };
    }
    if (t === 'email') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
        return { value: null, error: `Email invalide : "${trimmed}"` };
      }
      return { value: trimmed };
    }
    if (t === 'ref-org')
      return resolveRef(
        trimmed,
        ctx.organisations as unknown as Record<string, unknown>[],
        'idOrganisation',
        'nomOrganisation',
        'organisation',
      );
    if (t === 'ref-user')
      return resolveRef(
        trimmed,
        ctx.users as unknown as Record<string, unknown>[],
        'idUser',
        'nomComplet',
        'utilisateur',
      );
    return { value: trimmed };
  }

  // Custom field
  const cf = meta.field;
  if (cf.typeField === 'number') {
    const n = Number(trimmed);
    if (Number.isNaN(n)) return { value: null, error: `"${trimmed}" n'est pas un nombre` };
    return { value: n };
  }
  if (cf.typeField === 'date') {
    const iso = parseDate(trimmed);
    if (!iso) return { value: null, error: `Date illisible : "${trimmed}"` };
    return { value: iso };
  }
  if (cf.typeField === 'boolean') {
    const v = trimmed.toLowerCase();
    if (['1', 'oui', 'true', 'yes', 'y', 'o'].includes(v)) return { value: true };
    if (['0', 'non', 'false', 'no', 'n'].includes(v)) return { value: false };
    return { value: null, error: `Booléen illisible : "${trimmed}"` };
  }
  if (cf.typeField === 'select') {
    const opts = cf.options?.values ?? [];
    if (opts.includes(trimmed)) return { value: trimmed };
    const match = opts.find((o) => o.toLowerCase() === trimmed.toLowerCase());
    if (match) return { value: match };
    return { value: null, error: `"${trimmed}" hors valeurs autorisées (${opts.join(', ')})` };
  }
  return { value: trimmed };
}

function resolveRef<T extends Record<string, unknown>>(
  raw: string,
  list: T[],
  idKey: keyof T,
  nameKey: keyof T,
  label: string,
): { value: unknown; error?: string } {
  // Tentative ID numérique
  const n = Number(raw);
  if (Number.isFinite(n)) {
    const byId = list.find((x) => x[idKey] === n);
    if (byId) return { value: n };
    return { value: null, error: `${label} ID ${n} introuvable` };
  }
  // Match par nom (case-insensitive exact)
  const matches = list.filter((x) => String(x[nameKey]).toLowerCase() === raw.toLowerCase());
  if (matches.length === 1) return { value: matches[0]![idKey] };
  if (matches.length === 0) return { value: null, error: `${label} introuvable : "${raw}"` };
  return { value: null, error: `${label} ambigu (${matches.length} matches) : "${raw}"` };
}

function parseDate(s: string): string | null {
  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // ISO datetime
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  // FR DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const [, d, mm, y] = m;
    return `${y}-${mm!.padStart(2, '0')}-${d!.padStart(2, '0')}`;
  }
  return null;
}

export function prepareRows(
  rows: Record<string, string>[],
  mapping: Record<string, string | null>,
  ctx: PrepareContext,
): PreparedRow[] {
  const byKey = new Map(ctx.crmFields.map((f) => [f.key, f]));
  const emailIdx = new Map<string, Contact>();
  for (const c of ctx.existingContacts) {
    if (c.emailPrincipal) emailIdx.set(c.emailPrincipal.toLowerCase(), c);
  }

  return rows.map((row, rowIndex) => {
    const errors: string[] = [];
    const fields: PreparedField[] = [];
    const customData: Record<string, unknown> = {};
    let targetId: number | undefined;

    for (const [csvHeader, crmKey] of Object.entries(mapping)) {
      if (!crmKey) continue;
      const meta = byKey.get(crmKey);
      if (!meta) continue;
      const raw = row[csvHeader] ?? '';
      if (raw.trim() === '') continue;
      const { value, error } = coerceValue(meta, raw, ctx);
      if (error) {
        errors.push(`${meta.label} : ${error}`);
        continue;
      }
      if (meta.source === 'custom') {
        if (value !== null) customData[meta.key] = value;
      } else {
        if (meta.key === 'idContact') {
          targetId = value as number;
        } else if (value !== null) {
          fields.push({ key: meta.key, source: 'native', value });
        }
      }
    }

    const operation: 'create' | 'update' = targetId ? 'update' : 'create';
    let dupContact: Contact | undefined;
    if (operation === 'create') {
      const emailField = fields.find((f) => f.key === 'emailPrincipal');
      if (emailField && typeof emailField.value === 'string') {
        const match = emailIdx.get(emailField.value.toLowerCase());
        if (match) dupContact = match;
      }
    }

    return { rowIndex, rawValues: row, fields, customData, errors, operation, targetId, dupContact };
  });
}

export function buildPayload(row: PreparedRow): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const f of row.fields) payload[f.key] = f.value;
  if (Object.keys(row.customData).length > 0) payload.customData = row.customData;
  return payload;
}
