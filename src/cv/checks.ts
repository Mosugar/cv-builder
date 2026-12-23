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
    ...cv.experience.map((e) => ({
      section: 'experience' as const,
      step: 'experience' as const,
      id: e.id,
      label: e.title.trim() || e.employer.trim(),
      range: e,
      description: e.description,
    })),
    ...cv.education.map((e) => ({
      section: 'education' as const,
      step: 'education' as const,
      id: e.id,
      label: e.degree.trim() || e.school.trim(),
      range: e,
      description: null,
    })),
  ];

  for (const item of ranged) {
    const base = { step: item.step, section: item.section, entryId: item.id, subject: item.label || undefined };
    if (!item.label) checks.push({ ...base, id: 'untitled', severity: 'warning' });
    if (!item.range.start.year.trim()) checks.push({ ...base, id: 'missingStart', severity: 'warning' });
    if (!item.range.current && !item.range.end.year.trim()) {
      checks.push({ ...base, id: 'missingEnd', severity: 'warning' });
    }
    if (rangeError(item.range)) checks.push({ ...base, id: 'endBeforeStart', severity: 'warning' });
    if (item.description !== null && !item.description.trim()) {
      checks.push({ ...base, id: 'emptyDescription', severity: 'warning' });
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
