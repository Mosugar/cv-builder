import { compareDates } from './format';
import type { CV, DateRange, ListSection, PartialDate } from './types';

export type StepId = 'contact' | 'experience' | 'education' | 'skills' | 'summary' | 'review';

export const STEPS: StepId[] = ['contact', 'experience', 'education', 'skills', 'summary', 'review'];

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
  | 'noSkills';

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
}

export const MAX_PAGES = 2;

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

  if (pageCount !== null && pageCount > MAX_PAGES) {
    checks.push({ id: 'tooLong', step: 'review', severity: 'warning', pages: pageCount });
  }
  if (!cv.summary.trim()) checks.push({ id: 'noSummary', step: 'summary', severity: 'tip' });
  if (cv.skills.filter((s) => s.name.trim()).length === 0) {
    checks.push({ id: 'noSkills', step: 'skills', severity: 'tip' });
  }
  return checks;
}
