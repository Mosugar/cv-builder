import { compareDates } from './format';
import { glyphSample, missingGlyphs, pdfFields, type PdfField } from './glyphs';
import type { CV, DateRange, Lang, ListSection, PartialDate } from './types';

export type StepId = 'contact' | 'experience' | 'education' | 'skills' | 'summary' | 'sections' | 'design' | 'review';

export const STEPS: StepId[] = ['contact', 'experience', 'education', 'skills', 'summary', 'sections', 'design', 'review'];

export type FieldError = 'email' | 'year' | 'monthWithoutYear' | 'endBeforeStart' | 'url';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(value: string): FieldError | null {
  const v = value.trim();
  return v && !EMAIL_RE.test(v) ? 'email' : null;
}

export function urlError(value: string): FieldError | null {
  const v = value.trim();
  return v && (/\s/.test(v) || !/\.[a-z]{2,}/i.test(v)) ? 'url' : null;
}

export function dateError(date: PartialDate): FieldError | null {
  const y = date.year.trim();
  if (y) {
    const n = Number(y);
    if (!/^\d{4}$/.test(y) || n < 1940 || n > new Date().getFullYear() + 10) return 'year';
  } else if (date.month) {
    return 'monthWithoutYear';
  }
  return null;
}

export function rangeError(range: DateRange): FieldError | null {
  if (range.current) return null;
  const cmp = compareDates(range.start, range.end);
  return cmp !== null && cmp > 0 ? 'endBeforeStart' : null;
}

export type CheckId =
  | 'noName'
  | 'noEmail'
  | 'badEmail'
  | 'noPhone'
  | 'noExperienceOrEducation'
  | 'emptyEntry'
  | 'untitled'
  | 'missingStart'
  | 'missingEnd'
  | 'endBeforeStart'
  | 'emptyDescription'
  | 'tooLong'
  | 'noSummary'
  | 'noSkills'
  | 'mixedLanguage'
  | 'nameCase'
  | 'sameLevel'
  | 'overlap'
  | 'futureDate'
  | 'longSpan'
  | 'missingGlyphs';

export interface Check {
  id: CheckId;
  step: StepId;
  /** 'warning' means something is missing or wrong; 'tip' is optional advice. */
  severity: 'warning' | 'tip';
  /** Short label for the entry concerned, e.g. a job title. */
  subject?: string;
  section?: ListSection;
  entryId?: string;
  /** The field to focus when jumping to the entry. */
  field?: string;
  pages?: number;
  /** Characters the PDF cannot draw, for 'missingGlyphs'. */
  chars?: string;
}

export const MAX_PAGES = 2;

// Short words that only one of the two languages uses a lot. "a", "on", "as" and "en" are
// left out on purpose: they are common in both.
const STOPWORDS: Record<Lang, Set<string>> = {
  en: new Set('the and with for of to in at by from my our is are was were have has this that which an i we'.split(' ')),
  fr: new Set('le la les et avec pour de des du un une dans sur au aux mon ma mes nos est sont été ce cette qui que par je nous d l'.split(' ')),
};

/**
 * The language a text seems to be written in, from its short common words, or null when
 * there are too few of them to tell or the text mixes both evenly.
 */
export function guessLanguage(text: string): Lang | null {
  const words = text.toLowerCase().split(/[^a-zà-ÿœæ]+/);
  const count = { en: 0, fr: 0 };
  for (const w of words) {
    if (STOPWORDS.en.has(w)) count.en += 1;
    if (STOPWORDS.fr.has(w)) count.fr += 1;
  }
  if (count.en + count.fr < 3) return null;
  if (count.en >= 2 * count.fr + 2) return 'en';
  if (count.fr >= 2 * count.en + 2) return 'fr';
  return null;
}

/** Months since year 0, or null without a year. A missing month counts as January (start) or December (end). */
function monthIndex(date: PartialDate, end: boolean): number | null {
  if (!/^\d{4}$/.test(date.year)) return null;
  const month = Number(date.month) || (end ? 12 : 1);
  return Number(date.year) * 12 + month - 1;
}

function rangeMonths(r: DateRange, now: number): [number, number] | null {
  const start = monthIndex(r.start, false);
  const end = r.current ? now : monthIndex(r.end, true);
  return start === null || end === null ? null : [start, end];
}

/** The CV section a field belongs to, to skip hidden sections (contact details are always shown). */
function sectionOf(cv: CV, f: PdfField): string | null {
  if (f.step === 'contact') return null;
  if (f.step === 'summary') return 'summary';
  if (f.section === 'custom') return `custom:${cv.custom.find((e) => e.id === f.entryId)?.sectionId}`;
  if (f.section) return f.section;
  // A custom section's own title carries the section id.
  return `custom:${f.entryId}`;
}

/** Text the PDF would leave out because no embedded font can draw it, one warning per field. */
export function glyphChecks(cv: CV): Check[] {
  const hidden = new Set<string>(cv.layout.hidden);
  const checks: Check[] = [];
  for (const f of pdfFields(cv)) {
    const missing = missingGlyphs(f.text, cv.design.font);
    if (!missing.length) continue;
    const section = sectionOf(cv, f);
    if (section && hidden.has(section)) continue;
    checks.push({ id: 'missingGlyphs', severity: 'warning', step: f.step, section: f.section, entryId: f.entryId, field: f.field, subject: f.subject, chars: glyphSample(missing) });
  }
  return checks;
}

export function runChecks(cv: CV, pageCount: number | null): Check[] {
  const checks: Check[] = [];
  const c = cv.contact;
  if (!c.fullName.trim()) checks.push({ id: 'noName', step: 'contact', severity: 'warning' });
  if (!c.email.trim()) checks.push({ id: 'noEmail', step: 'contact', severity: 'warning' });
  else if (emailError(c.email)) checks.push({ id: 'badEmail', step: 'contact', severity: 'warning' });
  if (!c.phone.trim()) checks.push({ id: 'noPhone', step: 'contact', severity: 'tip' });

  const hasExp = cv.experience.length > 0;
  if (!hasExp && cv.education.length === 0) {
    checks.push({ id: 'noExperienceOrEducation', step: 'experience', severity: 'warning' });
  }

  const ranged = [
    ...cv.experience.map((e, index) => ({
      section: 'experience' as const,
      step: 'experience' as const,
      id: e.id,
      index,
      label: e.title.trim() || e.employer.trim(),
      titleField: 'title',
      range: e,
      text: [e.title, e.employer, e.city, e.description],
      description: e.description,
    })),
    ...cv.education.map((e, index) => ({
      section: 'education' as const,
      step: 'education' as const,
      id: e.id,
      index,
      label: e.degree.trim() || e.school.trim(),
      titleField: 'degree',
      range: e,
      text: [e.degree, e.school, e.city, e.description],
      description: null,
    })),
  ];

  for (const item of ranged) {
    // Untitled entries are named by their position: "#2".
    const base = { step: item.step, section: item.section, entryId: item.id, subject: item.label || `#${item.index + 1}` };
    const r = item.range;
    const empty = item.text.every((v) => !v.trim()) && !r.start.year && !r.start.month && !r.end.year && !r.end.month && !r.current;
    if (empty) {
      // One clear message instead of a warning per missing field.
      checks.push({ ...base, id: 'emptyEntry', severity: 'warning' });
      continue;
    }
    if (!item.label) checks.push({ ...base, id: 'untitled', severity: 'warning', field: item.titleField });
    if (!r.start.year.trim()) checks.push({ ...base, id: 'missingStart', severity: 'warning', field: 'start' });
    if (!r.current && !r.end.year.trim()) checks.push({ ...base, id: 'missingEnd', severity: 'warning', field: 'end' });
    if (rangeError(r)) checks.push({ ...base, id: 'endBeforeStart', severity: 'warning', field: 'end' });
    if (item.description !== null && !item.description.trim()) {
      checks.push({ ...base, id: 'emptyDescription', severity: 'warning', field: 'description' });
    }
  }

  const lang = cv.settings.cvLanguage;
  const now = new Date().getFullYear() * 12 + new Date().getMonth();

  if (c.fullName.trim() && /\p{L}/u.test(c.fullName) && c.fullName === c.fullName.toLocaleLowerCase()) {
    checks.push({ id: 'nameCase', step: 'contact', severity: 'warning', field: 'fullName' });
  }

  // Text in the other language: one warning per field, never an automatic change.
  const texts: Array<Omit<Check, 'id' | 'severity'> & { text: string }> = [
    { step: 'contact', field: 'headline', text: c.headline },
    { step: 'summary', field: 'summary', text: cv.summary, subject: undefined },
    ...cv.experience.map((e, i) => ({ step: 'experience' as const, section: 'experience' as const, entryId: e.id, field: 'description', subject: e.title.trim() || `#${i + 1}`, text: `${e.title} ${e.description}` })),
    ...cv.education.map((e, i) => ({ step: 'education' as const, section: 'education' as const, entryId: e.id, field: 'description', subject: e.degree.trim() || `#${i + 1}`, text: `${e.degree} ${e.description}` })),
    ...cv.projects.map((p, i) => ({ step: 'experience' as const, section: 'projects' as const, entryId: p.id, field: 'description', subject: p.name.trim() || `#${i + 1}`, text: `${p.role} ${p.description}` })),
    ...cv.courses.map((co, i) => ({ step: 'education' as const, section: 'courses' as const, entryId: co.id, field: 'description', subject: co.name.trim() || `#${i + 1}`, text: `${co.name} ${co.description}` })),
    ...cv.custom.map((e, i) => ({ step: 'sections' as const, section: 'custom' as const, entryId: e.id, field: 'description', subject: e.title.trim() || `#${i + 1}`, text: `${e.title} ${e.subtitle} ${e.description}` })),
  ];
  for (const { text, ...where } of texts) {
    const guess = guessLanguage(text);
    if (guess && guess !== lang) checks.push({ ...where, id: 'mixedLanguage', severity: 'warning' });
  }

  const levels = cv.languages.filter((l) => l.name.trim()).map((l) => l.level);
  if (levels.length >= 2 && levels.every((l) => l && l === levels[0])) {
    checks.push({ id: 'sameLevel', step: 'skills', severity: 'tip' });
  }

  const ranges = [
    ...cv.experience.map((e) => ({ step: 'experience' as const, section: 'experience' as const, id: e.id, label: e.title.trim() || e.employer.trim(), r: e as DateRange })),
    ...cv.education.map((e) => ({ step: 'education' as const, section: 'education' as const, id: e.id, label: e.degree.trim() || e.school.trim(), r: e as DateRange })),
    ...cv.projects.map((p) => ({ step: 'experience' as const, section: 'projects' as const, id: p.id, label: p.name.trim(), r: p as DateRange })),
  ];
  for (const item of ranges) {
    const where = { step: item.step, section: item.section, entryId: item.id, subject: item.label || undefined };
    const start = monthIndex(item.r.start, false);
    const end = item.r.current ? null : monthIndex(item.r.end, false);
    // A future end date is normal for studies and projects (expected end), not for a past job.
    if ((start !== null && start > now) || (item.section === 'experience' && end !== null && end > now)) {
      checks.push({ ...where, id: 'futureDate', severity: 'warning', field: start !== null && start > now ? 'start' : 'end' });
    }
    const span = rangeMonths(item.r, now);
    if (span && span[1] - span[0] > 45 * 12) checks.push({ ...where, id: 'longSpan', severity: 'warning', field: 'start' });
  }

  // Jobs that overlap by more than a month: fine for part-time work, so only a suggestion.
  const jobs = cv.experience.map((e) => ({ e, span: rangeMonths(e, now) })).filter((j) => j.span);
  for (let i = 0; i < jobs.length; i++) {
    for (let j = i + 1; j < jobs.length; j++) {
      const [a, b] = [jobs[i]!, jobs[j]!];
      const overlap = Math.min(a.span![1], b.span![1]) - Math.max(a.span![0], b.span![0]);
      if (overlap > 1) {
        const names = [a.e, b.e].map((e) => e.title.trim() || e.employer.trim() || '?');
        checks.push({ id: 'overlap', step: 'experience', section: 'experience', entryId: b.e.id, field: 'start', severity: 'tip', subject: names.join(' / ') });
      }
    }
  }

  checks.push(...glyphChecks(cv));

  if (pageCount !== null && pageCount > MAX_PAGES) {
    checks.push({ id: 'tooLong', step: 'review', severity: 'warning', pages: pageCount });
  }
  if (!cv.summary.trim()) checks.push({ id: 'noSummary', step: 'summary', severity: 'tip' });
  if (cv.skills.filter((s) => s.name.trim()).length === 0) {
    checks.push({ id: 'noSkills', step: 'skills', severity: 'tip' });
  }
  return checks;
}
