import type { BuiltInSection, DateRange, Lang, LanguageLevel, PartialDate } from './types';

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};

export const MONTH_NAMES: Record<Lang, string[]> = {
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  fr: [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  ],
};

const PRESENT: Record<Lang, string> = { en: 'Present', fr: 'Aujourd’hui' };

/** "2021-03" style input becomes "Mar 2021" / "mars 2021". A month without a year shows nothing. */
export function formatDate(date: PartialDate, lang: Lang): string {
  const year = date.year.trim();
  if (!/^\d{4}$/.test(year)) return '';
  const m = Number(date.month);
  if (m >= 1 && m <= 12) return `${MONTHS[lang][m - 1]} ${year}`;
  return year;
}

/** Joins start and end with an en dash, skipping missing parts. */
export function formatRange(range: DateRange, lang: Lang): string {
  const start = formatDate(range.start, lang);
  const end = range.current ? PRESENT[lang] : formatDate(range.end, lang);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end;
}

/** One bullet per non-empty line. Leading bullet characters typed by the user are removed. */
export function toBullets(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-–—*]\s+|[•·▪●]\s*)/, '').trim())
    .filter(Boolean);
}

/** Joins the non-empty parts with a separator. */
export function joinParts(parts: Array<string | undefined>, sep: string): string {
  return parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(sep);
}

/** Compares two partial dates. Returns null when either lacks a year. */
export function compareDates(a: PartialDate, b: PartialDate): number | null {
  if (!/^\d{4}$/.test(a.year) || !/^\d{4}$/.test(b.year)) return null;
  const ya = Number(a.year);
  const yb = Number(b.year);
  if (ya !== yb) return ya - yb;
  if (!a.month || !b.month) return 0;
  return Number(a.month) - Number(b.month);
}

export const CV_HEADINGS: Record<
  Lang,
  Record<BuiltInSection, string> & { technologies: string; other: string }
> = {
  en: {
    summary: 'Summary',
    experience: 'Experience',
    projects: 'Projects',
    education: 'Education',
    skills: 'Skills',
    languages: 'Languages',
    courses: 'Courses and certifications',
    technologies: 'Technologies',
    other: 'Other',
  },
  fr: {
    summary: 'Profil',
    experience: 'Expérience professionnelle',
    projects: 'Projets',
    education: 'Formation',
    skills: 'Compétences',
    languages: 'Langues',
    courses: 'Cours et certifications',
    technologies: 'Technologies',
    other: 'Autres',
  },
};

export const LEVEL_LABELS: Record<Lang, Record<Exclude<LanguageLevel, ''>, string>> = {
  en: {
    native: 'Native',
    fluent: 'Fluent',
    advanced: 'Advanced',
    intermediate: 'Intermediate',
    basic: 'Basic',
  },
  fr: {
    native: 'Langue maternelle',
    fluent: 'Courant',
    advanced: 'Avancé',
    intermediate: 'Intermédiaire',
    basic: 'Notions',
  },
};

export function formatLanguage(name: string, level: LanguageLevel, lang: Lang): string {
  const label = level ? LEVEL_LABELS[lang][level] : '';
  return joinParts([name, label], ' – ');
}
