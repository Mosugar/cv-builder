import { SCHEMA_VERSION, defaultSettings, emptyCV, hasContent, newId } from './defaults';
import { parseCVFile } from './schema';
import type { CV, Lang } from './types';

/** The single CV saved by version 1. Read once, copied into the library, then removed. */
export const LEGACY_KEY = 'cv-builder:data';
const INDEX_KEY = 'cv-builder:index';
const CV_PREFIX = 'cv-builder:cv:';
const BACKUP_PREFIX = 'cv-builder:unreadable-backup';
/** The job ad pasted in "Compare with a job ad", kept apart so it never reaches the CV itself. */
const JOB_PREFIX = 'cv-builder:job:';

export interface CvMeta {
  id: string;
  /** The name the user gave; empty means "named after the person". */
  name: string;
  updatedAt: number;
  /** False until the welcome questions were answered or skipped for this CV. */
  welcomed: boolean;
}

export interface Library {
  active: string;
  cvs: CvMeta[];
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const cvKey = (id: string) => CV_PREFIX + id;

/**
 * Fired after a CV or the list changes in this browser. The account code, loaded only for people
 * who signed in, listens to it to save the change to their account.
 */
export const LOCAL_CHANGE = 'cv-builder:local-change';
let quiet = 0;
function changed() {
  if (quiet) return;
  try {
    window.dispatchEvent(new Event(LOCAL_CHANGE));
  } catch {
    // no window (tests, server)
  }
}

/** Runs writes that come from the account itself, without announcing them as local changes. */
export function quietly<T>(fn: () => T): T {
  quiet += 1;
  try {
    return fn();
  } finally {
    quiet -= 1;
  }
}

let flushHook: () => void = () => {};
/** The editor registers how to save the change it is still holding, so it can be saved first. */
export function setFlushHook(fn: () => void) {
  flushHook = fn;
}
export function flushPending() {
  flushHook();
}

/** Keeps data that cannot be read aside instead of losing it. */
function backup(ls: Storage, raw: string, id: string) {
  try {
    ls.setItem(`${BACKUP_PREFIX}:${id}`, raw);
  } catch {
    // storage full or blocked: nothing more we can do
  }
}

function parseRaw(raw: string | null): CV | null {
  if (!raw) return null;
  try {
    const result = parseCVFile(JSON.parse(raw));
    return result.ok ? result.cv : null;
  } catch {
    return null;
  }
}

function writeIndex(ls: Storage, library: Library): boolean {
  try {
    ls.setItem(INDEX_KEY, JSON.stringify(library));
    return true;
  } catch {
    return false;
  }
}

function readIndex(ls: Storage): Library | null {
  try {
    const data = JSON.parse(ls.getItem(INDEX_KEY) ?? 'null') as Library | null;
    if (!data || !Array.isArray(data.cvs)) return null;
    const cvs = data.cvs.filter((c) => c && typeof c.id === 'string' && c.id).map((c) => ({
      id: c.id,
      name: typeof c.name === 'string' ? c.name : '',
      updatedAt: Number(c.updatedAt) || 0,
      welcomed: c.welcomed !== false,
    }));
    if (cvs.length === 0) return null;
    return { active: cvs.some((c) => c.id === data.active) ? data.active : cvs[0]!.id, cvs };
  } catch {
    return null;
  }
}

/**
 * Opens the library of CVs, creating it on first use. A CV saved by version 1 is moved in
 * without losing anything: the old key is removed only once the copy is safely written.
 */
export function loadLibrary(): Library {
  const ls = storage();
  const fresh = (): Library => ({ active: newId(), cvs: [] });
  if (!ls) return fresh();
  const existing = readIndex(ls);
  const legacy = ls.getItem(LEGACY_KEY);
  if (existing && !legacy) return existing;

  const library = existing ?? fresh();
  if (legacy) {
    const id = existing ? newId() : library.active;
    try {
      ls.setItem(cvKey(id), legacy);
      library.cvs.push({ id, name: '', updatedAt: Date.now(), welcomed: true });
      library.active = id;
      if (writeIndex(ls, library)) ls.removeItem(LEGACY_KEY);
    } catch {
      // Storage full: keep using the old key until there is room.
      return { active: id, cvs: [{ id, name: '', updatedAt: Date.now(), welcomed: true }] };
    }
  }
  return library;
}

export function saveLibrary(library: Library): boolean {
  const ls = storage();
  const ok = ls ? writeIndex(ls, library) : false;
  if (ok) changed();
  return ok;
}

/** Reads one CV. Unreadable data is kept aside under a backup key instead of being lost. */
export function loadCV(id: string, lang: Lang = 'en'): CV {
  const ls = storage();
  const raw = ls?.getItem(cvKey(id)) ?? ls?.getItem(LEGACY_KEY) ?? null;
  const cv = parseRaw(raw);
  if (cv) return cv;
  if (ls && raw) backup(ls, raw, id);
  return emptyCV(defaultSettings(lang));
}

export function cvExists(id: string): boolean {
  return Boolean(storage()?.getItem(cvKey(id)));
}

/** Saves one CV and stamps the library. Returns false when storage is full or blocked. */
export function saveCV(id: string, cv: CV): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    ls.setItem(cvKey(id), JSON.stringify({ app: 'cv-builder', schemaVersion: SCHEMA_VERSION, cv }));
  } catch {
    return false;
  }
  if (ls.getItem(LEGACY_KEY)) {
    try {
      ls.removeItem(LEGACY_KEY);
    } catch {
      // ignore
    }
  }
  const library = readIndex(ls) ?? { active: id, cvs: [] };
  const meta = library.cvs.find((c) => c.id === id);
  if (meta) meta.updatedAt = Date.now();
  else library.cvs.push({ id, name: '', updatedAt: Date.now(), welcomed: true });
  writeIndex(ls, library);
  changed();
  return true;
}

/** The saved JSON of one CV, kept in memory so a deletion can be undone. */
export function readRawCV(id: string): string | null {
  return storage()?.getItem(cvKey(id)) ?? null;
}

export function writeRawCV(id: string, raw: string): boolean {
  try {
    storage()?.setItem(cvKey(id), raw);
    changed();
    return true;
  } catch {
    return false;
  }
}

export function removeSavedCV(id: string): void {
  const ls = storage();
  try {
    ls?.removeItem(cvKey(id));
    ls?.removeItem(`${BACKUP_PREFIX}:${id}`);
    ls?.removeItem(JOB_PREFIX + id);
  } catch {
    // ignore
  }
}

/** Clears one CV's saved data (the "Clear my data" action applies to the open CV). */
export function clearSavedCV(id: string): void {
  removeSavedCV(id);
  try {
    storage()?.removeItem(LEGACY_KEY);
  } catch {
    // ignore
  }
}

/** True when a CV with content was saved before: the landing page then offers "Continue my CV". */
export function hasSavedWork(): boolean {
  const ls = storage();
  if (!ls) return false;
  const library = readIndex(ls);
  const raws = [...(library?.cvs ?? []).map((c) => ls.getItem(cvKey(c.id))), ls.getItem(LEGACY_KEY)];
  return raws.some((raw) => {
    const cv = parseRaw(raw);
    return cv !== null && hasContent(cv);
  });
}

/**
 * Saves an imported CV as a new CV in the library and makes it the open one. Nothing is ever
 * overwritten; only CVs with no name and nothing written in them (such as the blank one a first
 * visit creates) are dropped, as they hold nothing to lose. Returns the new id, or null when
 * storage is full or blocked.
 */
export function addImportedCV(library: Library, cv: CV): string | null {
  const id = newId();
  if (!saveCV(id, cv)) return null;
  // Data that cannot be read is never treated as blank.
  const isBlank = (cid: string) => {
    const raw = readRawCV(cid);
    if (raw === null) return true;
    const saved = parseRaw(raw);
    return saved !== null && !hasContent(saved);
  };
  const blank = library.cvs.filter((c) => c.id !== id && !c.name && isBlank(c.id));
  for (const c of blank) removeSavedCV(c.id);
  library.cvs = library.cvs.filter((c) => !blank.includes(c));
  if (!library.cvs.some((c) => c.id === id)) library.cvs.push({ id, name: '', updatedAt: Date.now(), welcomed: true });
  library.active = id;
  return id;
}

export interface JobAd {
  text: string;
  /** Items the user hid from the comparison. */
  hidden: string[];
}

export const MAX_JOB_AD = 20_000;

/** The job ad saved with one CV, or null. */
export function loadJobAd(id: string): JobAd | null {
  try {
    const data = JSON.parse(storage()?.getItem(JOB_PREFIX + id) ?? 'null') as Partial<JobAd> | null;
    if (!data || typeof data.text !== 'string') return null;
    const hidden = Array.isArray(data.hidden) ? data.hidden.filter((h): h is string => typeof h === 'string').slice(0, 500) : [];
    return { text: data.text.slice(0, MAX_JOB_AD), hidden };
  } catch {
    return null;
  }
}

/** Saves or, with null, deletes the job ad of one CV. Returns false when storage is full or blocked. */
export function saveJobAd(id: string, ad: JobAd | null): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    if (ad) ls.setItem(JOB_PREFIX + id, JSON.stringify(ad));
    else ls.removeItem(JOB_PREFIX + id);
    return true;
  } catch {
    return false;
  }
}
