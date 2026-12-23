import { z } from 'zod';
import { BUILT_IN_SECTIONS, SCHEMA_VERSION, defaultDesign, defaultLayout, newId } from './defaults';
import { FONTS, safeDesign } from './design';
import { exampleCV } from './example';
import { legacySnapshot } from './exampleTracking';
import type { CV, FontId, SectionId } from './types';

const MAX_SHORT = 300;
const MAX_LONG = 5000;
const MAX_ITEMS = 100;

const short = z.string().max(MAX_SHORT).default('');
const long = z.string().max(MAX_LONG).default('');

const month = z
  .string()
  .regex(/^(|0[1-9]|1[0-2])$/, 'Month must be empty or 01-12')
  .default('');
const year = z
  .string()
  .regex(/^(|\d{4})$/, 'Year must be empty or 4 digits')
  .default('');

const partialDate = z.object({ month, year }).default({ month: '', year: '' });

const id = z
  .string()
  .max(64)
  .optional()
  .transform((v) => (v && v.trim() ? v : newId()));

const range = {
  start: partialDate,
  end: partialDate,
  current: z.boolean().default(false),
};

const list = <T extends z.ZodType>(item: T) => z.array(item).max(MAX_ITEMS).default([]);

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const sectionId = z.string().regex(/^(summary|experience|projects|education|skills|languages|courses|custom:.{1,64})$/);

/** The CV content; also used for the snapshot of the example. */
const contentShape = {
  contact: z
    .object({
      fullName: short,
      headline: short,
      email: short,
      phone: short,
      location: short,
    })
    .default({ fullName: '', headline: '', email: '', phone: '', location: '' }),
  links: list(
    z.object({
      id,
      kind: z.enum(['linkedin', 'github', 'portfolio', 'custom']).default('custom'),
      label: short,
      url: short,
    }),
  ),
  summary: long,
  experience: list(
    z.object({ id, title: short, employer: short, city: short, description: long, ...range }),
  ),
  education: list(z.object({ id, degree: short, school: short, city: short, description: long, ...range })),
  projects: list(
    z.object({ id, name: short, role: short, url: short, technologies: short, description: long, ...range }),
  ),
  skills: list(z.object({ id, name: short })),
  languages: list(
    z.object({
      id,
      name: short,
      level: z.enum(['', 'native', 'fluent', 'advanced', 'intermediate', 'basic']).default(''),
    }),
  ),
  courses: list(z.object({ id, name: short, institution: short, date: partialDate, description: long })),
};

export const cvSchema = z.object({
  ...contentShape,
  customSections: z.array(z.object({ id, title: short })).max(20).default([]),
  custom: list(z.object({ id, sectionId: z.string().max(64), title: short, subtitle: short, description: long, ...range })),
  layout: z
    .object({
      order: z.array(sectionId).max(40).default([...BUILT_IN_SECTIONS]),
      hidden: z.array(sectionId).max(40).default([]),
    })
    .default(defaultLayout()),
  // Out-of-range numbers are brought back within the safe limits rather than rejected.
  design: z
    .object({
      font: z.string().default('plex-sans'),
      bodySize: z.number().default(10),
      nameSize: z.number().default(20),
      headingSize: z.number().default(11.5),
      spacing: z.number().default(1),
      margin: z.number().default(48),
      colors: z
        .object({ name: color.catch('#111111'), headings: color.catch('#111111'), lines: color.catch('#111111') })
        .default(defaultDesign().colors),
    })
    .default(defaultDesign()),
  photo: z
    .object({
      // A small JPEG or PNG, at most about 400 KB once encoded.
      data: z.string().max(560_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
      shape: z.enum(['round', 'square']).default('round'),
    })
    .nullable()
    .catch(null)
    .default(null),
  settings: z
    .object({
      cvLanguage: z.enum(['en', 'fr']).default('en'),
      paper: z.enum(['A4', 'LETTER']).default('A4'),
      cvLanguageChosen: z.boolean().default(false),
    })
    .default({ cvLanguage: 'en', paper: 'A4', cvLanguageChosen: false }),
  example: z.object(contentShape).nullable().default(null),
  /** Older files: replaced by `example`, migrated in parseCVFile. */
  isExample: z.boolean().optional(),
});

/** The envelope used for localStorage and JSON export. */
export const fileSchema = z.object({
  app: z.literal('cv-builder').optional(),
  schemaVersion: z.number().int().min(1),
  cv: z.unknown(),
});

export interface CVFile {
  app: 'cv-builder';
  schemaVersion: number;
  exportedAt?: string;
  cv: CV;
}

export type ParseResult = { ok: true; cv: CV } | { ok: false; error: string };

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Version 1 kept LinkedIn and the website as two contact fields; they become links. */
function contactLinksToList(content: Raw): Raw {
  const contact = isObject(content.contact) ? { ...content.contact } : {};
  const links: Raw[] = Array.isArray(content.links) ? [...(content.links as Raw[])] : [];
  for (const [field, kind] of [['linkedin', 'linkedin'], ['website', 'portfolio']] as const) {
    const url = contact[field];
    if (typeof url === 'string' && url.trim()) links.push({ id: `${field}-v1`, kind, label: '', url });
    delete contact[field];
  }
  return { ...content, contact, links };
}

/** Upgrades older envelopes, one version at a time. Nothing the user wrote is dropped. */
function migrate(version: number, cv: unknown): unknown {
  if (version > SCHEMA_VERSION) {
    throw new Error(`This file was made with a newer version (schema ${version}).`);
  }
  if (version < 2 && isObject(cv)) {
    const next = contactLinksToList(cv);
    if (isObject(cv.example)) next.example = contactLinksToList(cv.example);
    return next;
  }
  return cv;
}

function formatIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.length ? issue.path.join('.') : 'file';
  return `${path}: ${issue.message}`;
}

/** Validates unknown data (parsed JSON) into a CV. Never throws. */
export function parseCVFile(data: unknown): ParseResult {
  const envelope = fileSchema.safeParse(data);
  if (!envelope.success) {
    return { ok: false, error: 'This is not a CV Builder file (missing "schemaVersion" or "cv").' };
  }
  let raw: unknown;
  try {
    raw = migrate(envelope.data.schemaVersion, envelope.data.cv);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const result = cvSchema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues.slice(0, 3).map(formatIssue).join('; ');
    return { ok: false, error: `The file has invalid data. ${first}` };
  }
  const { isExample, ...cv } = result.data;
  const parsed = cv as CV;
  parsed.design = safeDesign({ ...parsed.design, font: (FONTS.some((f) => f.id === parsed.design.font) ? parsed.design.font : 'plex-sans') as FontId });
  // Entries of a custom section that no longer exists stay visible in a section of their own.
  const known = new Set(parsed.customSections.map((s) => s.id));
  for (const entry of parsed.custom) {
    if (!known.has(entry.sectionId)) {
      parsed.customSections.push({ id: entry.sectionId || newId(), title: '' });
      entry.sectionId ||= parsed.customSections[parsed.customSections.length - 1]!.id;
      known.add(entry.sectionId);
    }
  }
  parsed.layout.order = parsed.layout.order as SectionId[];
  if (isExample && !parsed.example) parsed.example = legacySnapshot(parsed, exampleCV(parsed.settings.cvLanguage));
  return { ok: true, cv: parsed };
}

export function parseCVJson(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  return parseCVFile(data);
}

export function toCVFile(cv: CV): CVFile {
  return { app: 'cv-builder', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), cv };
}
