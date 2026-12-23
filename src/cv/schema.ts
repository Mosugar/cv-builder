import { z } from 'zod';
import { SCHEMA_VERSION, newId } from './defaults';
import { exampleCV } from './example';
import { legacySnapshot } from './exampleTracking';
import type { CV } from './types';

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

/** The CV content; also used for the snapshot of the example. */
const contentShape = {
  contact: z
    .object({
      fullName: short,
      headline: short,
      email: short,
      phone: short,
      location: short,
      linkedin: short,
      website: short,
    })
    .default({ fullName: '', headline: '', email: '', phone: '', location: '', linkedin: '', website: '' }),
  summary: long,
  experience: list(
    z.object({ id, title: short, employer: short, city: short, description: long, ...range }),
  ),
  education: list(z.object({ id, degree: short, school: short, city: short, description: long, ...range })),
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

/** Upgrades older envelopes. Only version 1 exists so far. */
function migrate(version: number, cv: unknown): unknown {
  if (version > SCHEMA_VERSION) {
    throw new Error(`This file was made with a newer version (schema ${version}).`);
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
