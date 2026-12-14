/**
 * Minimal `{{varName}}` substitution in a template.
 * Variable names are snake_case in templates (see PROJET.md).
 * A variable missing from the dict, or null, is replaced with an empty string.
 *
 * No HTML escaping: the caller decides whether the result is meant for
 * HTML or plain text.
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
 * Extracts the unique list of variable names referenced in a template.
 * Useful to check that everything is available before rendering.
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
