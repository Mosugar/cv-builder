// What this browser knows about the account: which CVs are linked to it, and the version of each
// one at the last sync. Kept apart from the CVs, so a CV file is the same with or without an account.
import { readRawCV } from '../cv/storage';

export const SYNC_KEY = 'cv-builder:sync';
const CONFLICT_PREFIX = 'cv-builder:conflict:';

export interface SyncEntry {
  /** The id of the CV in the account; usually the same as here. */
  remote: string;
  /** The account's version at the last sync; 0 until it was first saved there. */
  version: number;
  /** A fingerprint of the CV and its name at the last sync. */
  hash: string;
}

export interface SyncMeta {
  userId: string;
  email: string;
  /** False until the person chose which CVs of this browser to save to the account. */
  chosen: boolean;
  /** Linked CVs, by their id in this browser. */
  cvs: Record<string, SyncEntry>;
  /** Account CVs removed from this browser only: they are not downloaded again. */
  hidden: string[];
  /**
   * CVs of this browser that stay here only: left unticked at the first choice, cleared, or deleted
   * from the account elsewhere. CVs created later are saved to the account automatically.
   */
  deviceOnly: string[];
  /** CVs changed both here and in the account, waiting for the person to choose. */
  conflicts: string[];
}

/** The account's version of a CV in conflict, kept until the person chooses. */
export interface ConflictCopy {
  version: number;
  name: string;
  raw: string;
  updatedAt: string;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readSync(): SyncMeta | null {
  try {
    const data = JSON.parse(storage()?.getItem(SYNC_KEY) ?? 'null') as Partial<SyncMeta> | null;
    if (!data || typeof data.userId !== 'string' || !data.userId) return null;
    const cvs: Record<string, SyncEntry> = {};
    for (const [id, e] of Object.entries(data.cvs ?? {})) {
      if (e && typeof e.remote === 'string') cvs[id] = { remote: e.remote, version: Number(e.version) || 0, hash: String(e.hash ?? '') };
    }
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    return {
      userId: data.userId,
      email: typeof data.email === 'string' ? data.email : '',
      chosen: data.chosen === true,
      cvs,
      hidden: strings(data.hidden),
      deviceOnly: strings(data.deviceOnly),
      conflicts: strings(data.conflicts),
    };
  } catch {
    return null;
  }
}

export function writeSync(meta: SyncMeta | null): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    if (meta) ls.setItem(SYNC_KEY, JSON.stringify(meta));
    else ls.removeItem(SYNC_KEY);
    return true;
  } catch {
    return false;
  }
}

/** FNV-1a, enough to notice that a CV changed since the last sync. */
export function hashOf(raw: string | null, name: string): string {
  const text = `${name}\u0000${raw ?? ''}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${text.length.toString(36)}`;
}

export type CvSyncStatus = 'device' | 'synced' | 'pending' | 'conflict';

/** Where one CV is saved: this browser only, the account too, not synced yet, or in two versions. */
export function syncStatus(meta: SyncMeta | null, id: string, name: string): CvSyncStatus {
  const entry = meta?.cvs[id];
  if (!meta || !entry) return 'device';
  if (meta.conflicts.includes(id)) return 'conflict';
  return entry.version > 0 && entry.hash === hashOf(readRawCV(id), name) ? 'synced' : 'pending';
}

export function readConflict(id: string): ConflictCopy | null {
  try {
    const data = JSON.parse(storage()?.getItem(CONFLICT_PREFIX + id) ?? 'null') as ConflictCopy | null;
    return data && typeof data.raw === 'string' ? data : null;
  } catch {
    return null;
  }
}

export function writeConflict(id: string, copy: ConflictCopy | null): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    if (copy) ls.setItem(CONFLICT_PREFIX + id, JSON.stringify(copy));
    else ls.removeItem(CONFLICT_PREFIX + id);
    return true;
  } catch {
    return false;
  }
}

/**
 * The CV leaves this browser (deleted here, or "Clear my data"), but stays in the account: it is
 * unlinked, and its account copy is not downloaded again here.
 */
export function forgetOnDevice(id: string): SyncEntry | null {
  const meta = readSync();
  const entry = meta?.cvs[id];
  if (!meta || !entry) {
    // Not linked: it must not be saved to the account as a new CV either.
    if (meta && !meta.deviceOnly.includes(id)) {
      meta.deviceOnly.push(id);
      writeSync(meta);
    }
    return null;
  }
  delete meta.cvs[id];
  if (entry.version > 0 && !meta.hidden.includes(entry.remote)) meta.hidden.push(entry.remote);
  if (!meta.deviceOnly.includes(id)) meta.deviceOnly.push(id);
  meta.conflicts = meta.conflicts.filter((c) => c !== id);
  writeConflict(id, null);
  writeSync(meta);
  return entry;
}

/** Undoes forgetOnDevice, when a deletion is undone. */
export function relink(id: string, entry: SyncEntry) {
  const meta = readSync();
  if (!meta) return;
  meta.cvs[id] = entry;
  meta.hidden = meta.hidden.filter((h) => h !== entry.remote);
  meta.deviceOnly = meta.deviceOnly.filter((d) => d !== id);
  writeSync(meta);
}
