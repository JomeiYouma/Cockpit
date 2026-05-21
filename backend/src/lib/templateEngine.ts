/**
 * Substitution minimale de `{{varName}}` dans un template.
 * Les noms de variables sont en snake_case côté templates (cf. PROJET.md).
 * Une variable absente du dict ou null est remplacée par une chaîne vide.
 *
 * Pas d'échappement HTML : c'est à l'appelant de décider si le résultat
 * est destiné à du HTML ou à du texte brut.
 */
export function renderTemplate(
  template: string,
  vars: Record<string, string | null | undefined>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (_match, name: string) => {
    const value = vars[name];
    return value == null ? '' : String(value);
  });
}

/**
 * Extrait la liste unique des noms de variables référencées dans un template.
 * Utile pour valider qu'on a tout ce qu'il faut avant le rendu.
 */
export function extractTemplateVariables(template: string): string[] {
  const re = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = re.exec(template)) !== null) {
    found.add(match[1]!);
  }
  return Array.from(found);
}
