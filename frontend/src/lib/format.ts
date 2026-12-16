const minutesBetween = (a: Date, b: Date) => Math.trunc((a.getTime() - b.getTime()) / 60_000);

export interface DisplayPrefs {
  timeZone: string;
  locale: string;
}

export const defaultPrefs: DisplayPrefs = { timeZone: 'UTC', locale: 'en-GB' };

const LOCALES: Record<string, string> = { en: 'en-GB', ar: 'ar', fr: 'fr-FR', es: 'es-ES', de: 'de-DE' };
export const localeFor = (language: string) => LOCALES[language] ?? 'en-GB';

export function formatDate(iso: string | null | undefined, prefs: DisplayPrefs = defaultPrefs): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(prefs.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: prefs.timeZone,
  }).format(new Date(iso));
}

export function formatAgo(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  const mins = Math.max(0, minutesBetween(now, new Date(iso)));
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins} m Ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)} h Ago`;
  return `${Math.floor(mins / 1440)} d Ago`;
}
