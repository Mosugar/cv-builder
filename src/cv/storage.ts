import { SCHEMA_VERSION, defaultSettings, emptyCV } from './defaults';
import { parseCVFile } from './schema';
import type { CV, Lang } from './types';

export const STORAGE_KEY = 'cv-builder:data';
const BACKUP_KEY = 'cv-builder:unreadable-backup';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads the saved CV. Unreadable data is kept aside under a backup key instead of being lost. */
export function loadCV(lang: Lang = 'en'): CV {
  const ls = storage();
  const raw = ls?.getItem(STORAGE_KEY);
  if (!raw) return emptyCV(defaultSettings(lang));
  try {
    const result = parseCVFile(JSON.parse(raw));
    if (result.ok) return result.cv;
  } catch {
    // fall through to backup
  }
  try {
    ls?.setItem(BACKUP_KEY, raw);
  } catch {
    // storage full or blocked: nothing more we can do
  }
  return emptyCV(defaultSettings(lang));
}

export function saveCV(cv: CV): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify({ app: 'cv-builder', schemaVersion: SCHEMA_VERSION, cv }));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedCV(): void {
  const ls = storage();
  try {
    ls?.removeItem(STORAGE_KEY);
    ls?.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
}
