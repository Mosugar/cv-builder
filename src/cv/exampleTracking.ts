import type { StepId } from './checks';
import { emptyDate, hasContent } from './defaults';
import type { CV, ExampleSnapshot, ListEntryMap, ListSection } from './types';

/** A field that still holds text from the fictional example. */
export interface ExampleField {
  step: StepId;
  section?: ListSection;
  entryId?: string;
  /** Name of the field: a Contact key, "summary", or a field of a list entry. */
  field: string;
  /** Short label of the entry, for example a job title. */
  entryLabel?: string;
}

type ExampleSection = Exclude<ListSection, 'custom'>;

const LIST_FIELDS: { [S in ExampleSection]: string[] } = {
  links: ['url', 'label'],
  experience: ['title', 'employer', 'city', 'start', 'end', 'description'],
  projects: ['name', 'role', 'url', 'start', 'end', 'technologies', 'description'],
  education: ['degree', 'school', 'city', 'start', 'end', 'description'],
  skills: ['name'],
  languages: ['name', 'level'],
  courses: ['name', 'institution', 'date', 'description'],
};

const LIST_STEP: Record<ExampleSection, StepId> = {
  links: 'contact',
  experience: 'experience',
  projects: 'experience',
  education: 'education',
  courses: 'education',
  skills: 'skills',
  languages: 'skills',
};

const SECTIONS = Object.keys(LIST_FIELDS) as ExampleSection[];
const CONTACT_FIELDS = ['fullName', 'headline', 'email', 'phone', 'location'] as const;

type AnyEntry = ListEntryMap[ExampleSection] & Record<string, unknown>;

/** The value compared for a field. "end" includes the "still here" box, since both show as the end date. */
function valueOf(entry: AnyEntry, field: string): unknown {
  if (field === 'end') return { end: entry.end, current: entry.current };
  return entry[field];
}

function isEmpty(value: unknown): boolean {
  if (typeof value === 'string') return value.trim() === '';
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if ('current' in v) return !v.current && isEmpty(v.end);
    return Object.values(v).every(isEmpty);
  }
  return !value;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function clearedValue(field: string): Record<string, unknown> {
  if (field === 'start' || field === 'date') return { [field]: emptyDate() };
  if (field === 'end') return { end: emptyDate(), current: false };
  return { [field]: '' };
}

function labelOf(entry: AnyEntry): string {
  const label = (entry.title ?? entry.degree ?? entry.name ?? entry.url ?? '') as string;
  return label.trim();
}

/** Lists every field that still holds example content, in the order of the steps. */
export function exampleLeftovers(cv: CV): ExampleField[] {
  const ex = cv.example;
  if (!ex) return [];
  const out: ExampleField[] = [];
  for (const field of CONTACT_FIELDS) {
    if (cv.contact[field].trim() && cv.contact[field] === ex.contact[field]) out.push({ step: 'contact', field });
  }
  for (const section of SECTIONS) {
    const originals = new Map((ex[section] as AnyEntry[]).map((e) => [e.id, e]));
    for (const entry of cv[section] as AnyEntry[]) {
      const original = originals.get(entry.id);
      if (!original) continue;
      for (const field of LIST_FIELDS[section]) {
        const value = valueOf(entry, field);
        if (!isEmpty(value) && same(value, valueOf(original, field))) {
          out.push({ step: LIST_STEP[section], section, entryId: entry.id, field, entryLabel: labelOf(entry) });
        }
      }
    }
  }
  if (cv.summary.trim() && cv.summary === ex.summary) out.push({ step: 'summary', field: 'summary' });
  const order: StepId[] = ['contact', 'experience', 'education', 'skills', 'summary'];
  return out.sort((a, b) => order.indexOf(a.step) - order.indexOf(b.step));
}

/**
 * Removes only the example content: fields the user edited and entries they added are kept.
 * Entries left completely empty are dropped.
 */
export function removeExampleContent(cv: CV): CV {
  const ex = cv.example;
  if (!ex) return cv;
  const contact = { ...cv.contact };
  for (const field of CONTACT_FIELDS) if (contact[field] === ex.contact[field]) contact[field] = '';
  const next: CV = { ...cv, contact, summary: cv.summary === ex.summary ? '' : cv.summary, example: null };
  for (const section of SECTIONS) {
    const originals = new Map((ex[section] as AnyEntry[]).map((e) => [e.id, e]));
    const list = (cv[section] as AnyEntry[])
      .map((entry) => {
        const original = originals.get(entry.id);
        if (!original) return entry;
        let updated = entry;
        for (const field of LIST_FIELDS[section]) {
          if (same(valueOf(entry, field), valueOf(original, field))) updated = { ...updated, ...clearedValue(field) };
        }
        return updated;
      })
      .filter((entry) => !originals.has(entry.id) || LIST_FIELDS[section].some((f) => !isEmpty(valueOf(entry, f))));
    (next as unknown as Record<string, unknown>)[section] = list;
  }
  return next;
}

/** True when the CV holds anything other than untouched example content. */
export function hasOwnContent(cv: CV): boolean {
  return hasContent(removeExampleContent(cv));
}

/** A deep copy of the content, kept to recognise example fields later. */
export function snapshotOf(cv: Pick<CV, keyof ExampleSnapshot>): ExampleSnapshot {
  return structuredClone({
    contact: cv.contact,
    links: cv.links,
    summary: cv.summary,
    experience: cv.experience,
    education: cv.education,
    projects: cv.projects,
    skills: cv.skills,
    languages: cv.languages,
    courses: cv.courses,
  });
}

/** Builds a snapshot for files saved before snapshots existed, matching entries by position. */
export function legacySnapshot(cv: CV, example: CV): ExampleSnapshot {
  const snap = snapshotOf(example);
  for (const section of SECTIONS) {
    const current = cv[section] as AnyEntry[];
    (snap[section] as AnyEntry[]).forEach((e, i) => {
      if (current[i]) e.id = current[i]!.id;
    });
  }
  return snap;
}
