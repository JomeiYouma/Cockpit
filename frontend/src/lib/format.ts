const dateFmt = new Intl.DateTimeFormat('fr-FR', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const relativeFmt = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });

export function formatDate(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return dateFmt.format(d);
}

export function formatDateTime(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return dateTimeFmt.format(d);
}

export function formatRelative(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMs = d.getTime() - Date.now();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (Math.abs(diffDays) < 1) {
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));
    return relativeFmt.format(diffHours, 'hour');
  }
  if (Math.abs(diffDays) < 30) return relativeFmt.format(diffDays, 'day');
  const diffMonths = Math.round(diffDays / 30);
  return relativeFmt.format(diffMonths, 'month');
}

export function humanizeEnum(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .replaceAll('_', ' ')
    .replace(/^./, (c) => c.toUpperCase());
}
