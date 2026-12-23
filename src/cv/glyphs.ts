import { COVERAGE } from '../pdf/coverage-data';
import type { StepId } from './checks';
import type { CV, FontId, ListSection } from './types';

// Spaces, line breaks, joiners and other invisible characters never need a glyph.
const INVISIBLE = /[\p{White_Space}\p{Cc}\p{Cf}]/u;

function covered(font: FontId, code: number): boolean {
  const ranges = COVERAGE[font];
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [start, end] = ranges[mid]!;
    if (code < start) hi = mid - 1;
    else if (code > end) lo = mid + 1;
    else return true;
  }
  return false;
}

/** The distinct characters of `text` the PDF cannot draw with this font, in order of appearance. */
export function missingGlyphs(text: string, font: FontId): string[] {
  const out: string[] = [];
  for (const ch of text) {
    if (INVISIBLE.test(ch) || out.includes(ch)) continue;
    if (!covered(font, ch.codePointAt(0)!)) out.push(ch);
  }
  return out;
}

/** A short sample for messages: "ع ر ب …" when there are many. */
export function glyphSample(chars: string[], max = 6): string {
  return chars.slice(0, max).join(' ') + (chars.length > max ? ' …' : '');
}

export interface PdfField {
  step: StepId;
  section?: ListSection;
  entryId?: string;
  /** The CV field, used to focus its input; none for a section title, which has no fixed input. */
  field?: string;
  subject?: string;
  text: string;
}

/** Every piece of text that can appear in the PDF, with where to edit it. */
export function pdfFields(cv: CV): PdfField[] {
  const c = cv.contact;
  const out: PdfField[] = (['fullName', 'headline', 'email', 'phone', 'location'] as const).map((field) => ({ step: 'contact', field, text: c[field] }));
  const label = (s: string, i: number) => s.trim() || `#${i + 1}`;
  cv.links.forEach((l, i) => {
    const subject = label(l.label || l.url, i);
    out.push({ step: 'contact', section: 'links', entryId: l.id, field: 'url', subject, text: l.url });
    if (l.kind === 'custom') out.push({ step: 'contact', section: 'links', entryId: l.id, field: 'label', subject, text: l.label });
  });
  out.push({ step: 'summary', field: 'summary', text: cv.summary });
  cv.experience.forEach((e, i) => {
    const base = { step: 'experience', section: 'experience', entryId: e.id, subject: label(e.title, i) } as const;
    out.push({ ...base, field: 'title', text: e.title }, { ...base, field: 'employer', text: e.employer }, { ...base, field: 'city', text: e.city }, { ...base, field: 'description', text: e.description });
  });
  cv.projects.forEach((p, i) => {
    const base = { step: 'experience', section: 'projects', entryId: p.id, subject: label(p.name, i) } as const;
    out.push(
      { ...base, field: 'name', text: p.name },
      { ...base, field: 'role', text: p.role },
      { ...base, field: 'url', text: p.url },
      { ...base, field: 'technologies', text: p.technologies },
      { ...base, field: 'description', text: p.description },
    );
  });
  cv.education.forEach((e, i) => {
    const base = { step: 'education', section: 'education', entryId: e.id, subject: label(e.degree, i) } as const;
    out.push({ ...base, field: 'degree', text: e.degree }, { ...base, field: 'school', text: e.school }, { ...base, field: 'city', text: e.city }, { ...base, field: 'description', text: e.description });
  });
  cv.courses.forEach((co, i) => {
    const base = { step: 'education', section: 'courses', entryId: co.id, subject: label(co.name, i) } as const;
    out.push({ ...base, field: 'name', text: co.name }, { ...base, field: 'institution', text: co.institution }, { ...base, field: 'description', text: co.description });
  });
  cv.skills.forEach((s, i) => out.push({ step: 'skills', section: 'skills', entryId: s.id, field: 'name', subject: label(s.name, i), text: s.name }));
  cv.languages.forEach((l, i) => out.push({ step: 'skills', section: 'languages', entryId: l.id, field: 'name', subject: label(l.name, i), text: l.name }));
  cv.customSections.forEach((s) => out.push({ step: 'sections', entryId: s.id, subject: s.title.trim() || undefined, text: s.title }));
  cv.custom.forEach((e, i) => {
    const base = { step: 'sections', section: 'custom', entryId: e.id, subject: label(e.title, i) } as const;
    out.push({ ...base, field: 'title', text: e.title }, { ...base, field: 'subtitle', text: e.subtitle }, { ...base, field: 'description', text: e.description });
  });
  return out;
}
