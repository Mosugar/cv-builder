// Brings the CVs of this browser and of the account together. Rules:
// - only linked CVs are sent, and only after a check with the same schema as an import;
// - a CV changed here and in the account is never overwritten: both versions are kept and the
//   person chooses;
// - a CV deleted from the account elsewhere stays here, unlinked;
// - account data that fails the check is left out and changes nothing here.
import { SCHEMA_VERSION, hasContent, newId } from '../cv/defaults';
import { parseCVFile } from '../cv/schema';
import { flushPending, loadLibrary, quietly, readRawCV, removeSavedCV, saveLibrary, writeRawCV, type Library } from '../cv/storage';
import { hashOf, readConflict, readSync, writeConflict, writeSync, type SyncMeta } from './syncState';

/** About 1 MB, as the database allows. */
export const MAX_CV_BYTES = 1_000_000;
/** As the database allows. */
export const MAX_CVS = 50;

export interface RemoteRow {
  id: string;
  name: string;
  version: number;
  updated_at: string;
  data?: unknown;
}

export type WriteResult = { ok: true; row: RemoteRow } | { ok: false; reason: 'exists' | 'conflict' | 'limit' | 'invalid' };

/** The account's side. Network failures throw. */
export interface Remote {
  list(): Promise<RemoteRow[]>;
  get(id: string): Promise<RemoteRow | null>;
  insert(id: string, name: string, data: unknown): Promise<WriteResult>;
  /** Changes the CV only if its version is still `base`. */
  update(id: string, base: number, name: string, data: unknown): Promise<WriteResult>;
  remove(id: string): Promise<void>;
}

export type Notice =
  | { kind: 'removedRemotely' | 'invalidRemote' | 'invalidLocal' | 'tooBig' | 'limit' | 'conflict'; id: string }
  | { kind: 'downloaded'; count: number };

export interface SyncResult {
  /** CVs of this browser that changed: the editor reopens the open one if it is among them. */
  changed: string[];
  notices: Notice[];
}

const envelope = (cv: unknown) => ({ app: 'cv-builder', schemaVersion: SCHEMA_VERSION, cv });

/** Checks account data with the import schema, and returns it as this browser saves it. */
function rawFromRemote(data: unknown): string | null {
  const parsed = parseCVFile(data);
  return parsed.ok ? JSON.stringify(envelope(parsed.cv)) : null;
}

/** Checks a CV of this browser before it is sent. */
function localPayload(raw: string | null): { data: unknown } | 'invalid' | 'tooBig' {
  if (!raw) return 'invalid';
  if (new Blob([raw]).size > MAX_CV_BYTES) return 'tooBig';
  try {
    const data: unknown = JSON.parse(raw);
    return parseCVFile(data).ok ? { data } : 'invalid';
  } catch {
    return 'invalid';
  }
}

const nameOf = (library: Library, id: string) => library.cvs.find((c) => c.id === id)?.name ?? '';

function sameCv(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const pa = parseCVFile(JSON.parse(a));
  const pb = parseCVFile(JSON.parse(b));
  return pa.ok && pb.ok && JSON.stringify(pa.cv) === JSON.stringify(pb.cv);
}

/** Keeps the account's version aside and marks the CV as being in two versions. */
function markConflict(meta: SyncMeta, localId: string, row: RemoteRow, raw: string) {
  writeConflict(localId, { version: row.version, name: row.name, raw, updatedAt: row.updated_at });
  if (!meta.conflicts.includes(localId)) meta.conflicts.push(localId);
}

/** One full sync. Saves the editor's pending change first. */
export async function syncOnce(remote: Remote): Promise<SyncResult> {
  flushPending();
  const rows = await remote.list();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const changed: string[] = [];
  const notices: Notice[] = [];
  const startMeta = readSync();
  if (!startMeta) return { changed, notices };
  const meta: SyncMeta = startMeta;
  const startIds = new Set(Object.keys(meta.cvs));

  // 0. Once the first choice is made, CVs created since then are saved to the account too.
  if (meta.chosen) {
    for (const c of loadLibrary().cvs) {
      if (meta.cvs[c.id] || meta.deviceOnly.includes(c.id)) continue;
      const raw = readRawCV(c.id);
      try {
        const parsed = raw ? parseCVFile(JSON.parse(raw)) : null;
        if (parsed?.ok && hasContent(parsed.cv)) meta.cvs[c.id] = { remote: c.id, version: 0, hash: '' };
      } catch {
        // unreadable: left alone
      }
    }
  }

  // 1. CVs of this browser that are linked to the account.
  for (const [localId, entry] of Object.entries(meta.cvs)) {
    let library = loadLibrary();
    if (!library.cvs.some((c) => c.id === localId) || readRawCV(localId) === null) {
      delete meta.cvs[localId];
      continue;
    }
    if (meta.conflicts.includes(localId)) continue;
    const row = byId.get(entry.remote);
    const raw = readRawCV(localId);
    const name = nameOf(library, localId);
    const localHash = hashOf(raw, name);

    if (!row) {
      if (entry.version > 0) {
        // Deleted from the account on another device: kept here, on this device only.
        delete meta.cvs[localId];
        if (!meta.deviceOnly.includes(localId)) meta.deviceOnly.push(localId);
        notices.push({ kind: 'removedRemotely', id: localId });
        continue;
      }
      const payload = localPayload(raw);
      if (payload === 'invalid' || payload === 'tooBig') {
        notices.push({ kind: payload === 'invalid' ? 'invalidLocal' : 'tooBig', id: localId });
        continue;
      }
      const result = await remote.insert(entry.remote, name, payload.data);
      if (result.ok) {
        meta.cvs[localId] = { remote: entry.remote, version: result.row.version, hash: localHash };
      } else if (result.reason === 'exists') {
        // Saved before from this browser, then unlinked: the same CV is simply linked again.
        const existing = await remote.get(entry.remote);
        const remoteRaw = existing ? rawFromRemote(existing.data) : null;
        if (!existing || !remoteRaw) {
          notices.push({ kind: 'invalidRemote', id: localId });
        } else if (sameCv(raw, remoteRaw) && existing.name === name) {
          meta.cvs[localId] = { remote: entry.remote, version: existing.version, hash: localHash };
        } else {
          meta.cvs[localId] = { remote: entry.remote, version: existing.version, hash: '' };
          markConflict(meta, localId, existing, remoteRaw);
          notices.push({ kind: 'conflict', id: localId });
        }
      } else {
        notices.push({ kind: result.reason === 'limit' ? 'limit' : 'invalidLocal', id: localId });
      }
      continue;
    }

    if (row.version === entry.version) {
      if (localHash === entry.hash) continue;
      const payload = localPayload(raw);
      if (payload === 'invalid' || payload === 'tooBig') {
        notices.push({ kind: payload === 'invalid' ? 'invalidLocal' : 'tooBig', id: localId });
        continue;
      }
      const result = await remote.update(entry.remote, entry.version, name, payload.data);
      if (result.ok) meta.cvs[localId] = { ...entry, version: result.row.version, hash: localHash };
      // Changed elsewhere in the meantime: the next sync sees the newer version.
      else if (result.reason !== 'conflict') notices.push({ kind: 'invalidLocal', id: localId });
      continue;
    }

    // The account has a newer version.
    const full = await remote.get(entry.remote);
    const remoteRaw = full ? rawFromRemote(full.data) : null;
    if (!full || !remoteRaw) {
      notices.push({ kind: 'invalidRemote', id: localId });
      continue;
    }
    flushPending();
    library = loadLibrary();
    const nowRaw = readRawCV(localId);
    const nowName = nameOf(library, localId);
    if (hashOf(nowRaw, nowName) === entry.hash) {
      // Nothing changed here since the last sync: take the account's version.
      quietly(() => {
        writeRawCV(localId, remoteRaw);
        const m = library.cvs.find((c) => c.id === localId);
        if (m) {
          m.name = full.name;
          m.updatedAt = Date.parse(full.updated_at) || Date.now();
        }
        saveLibrary(library);
      });
      meta.cvs[localId] = { ...entry, version: full.version, hash: hashOf(remoteRaw, full.name) };
      changed.push(localId);
    } else if (sameCv(nowRaw, remoteRaw) && nowName === full.name) {
      meta.cvs[localId] = { ...entry, version: full.version, hash: hashOf(nowRaw, nowName) };
    } else {
      markConflict(meta, localId, full, remoteRaw);
      notices.push({ kind: 'conflict', id: localId });
    }
  }

  // 2. Account CVs not in this browser yet, once the person made the first choice.
  if (meta.chosen) {
    const linked = new Set(Object.values(meta.cvs).map((e) => e.remote));
    const missing = rows.filter((r) => !linked.has(r.id) && !meta.hidden.includes(r.id));
    let added = 0;
    for (const row of missing) {
      const full = await remote.get(row.id);
      const remoteRaw = full ? rawFromRemote(full.data) : null;
      if (!full || !remoteRaw) {
        notices.push({ kind: 'invalidRemote', id: row.id });
        continue;
      }
      const library = loadLibrary();
      const localId = library.cvs.some((c) => c.id === full.id) || readRawCV(full.id) !== null ? newId() : full.id;
      quietly(() => {
        writeRawCV(localId, remoteRaw);
        library.cvs.push({ id: localId, name: full.name, updatedAt: Date.parse(full.updated_at) || Date.now(), welcomed: true });
        dropBlank(library, localId);
        saveLibrary(library);
      });
      meta.cvs[localId] = { remote: full.id, version: full.version, hash: hashOf(remoteRaw, full.name) };
      changed.push(localId);
      added += 1;
    }
    if (added) notices.push({ kind: 'downloaded', count: added });
  }

  // The account may have changed while this ran: keep what changed in the meantime.
  const latest = readSync();
  if (latest && latest.userId === meta.userId) {
    meta.chosen = latest.chosen;
    meta.hidden = [...new Set([...latest.hidden, ...meta.hidden])];
    meta.deviceOnly = [...new Set([...latest.deviceOnly, ...meta.deviceOnly])];
    // Linked while this ran: kept.
    for (const [id, e] of Object.entries(latest.cvs)) if (!startIds.has(id) && !(id in meta.cvs)) meta.cvs[id] = e;
    // Unlinked while this ran ("Clear my data", deleted here): stays unlinked.
    for (const id of latest.deviceOnly) if (!(id in latest.cvs)) delete meta.cvs[id];
    writeSync(meta);
  }
  return { changed, notices };
}

/**
 * A first visit makes one blank CV. When CVs arrive from the account, it is dropped, so the
 * person lands on their own CV. Only CVs with no name and nothing written in them are dropped.
 */
function dropBlank(library: Library, keep: string) {
  const blank = library.cvs.filter((c) => {
    if (c.id === keep || c.name) return false;
    const raw = readRawCV(c.id);
    if (raw === null) return true;
    try {
      const parsed = parseCVFile(JSON.parse(raw));
      return parsed.ok && !hasContent(parsed.cv);
    } catch {
      return false;
    }
  });
  if (blank.length === 0) return;
  const meta = readSync();
  for (const c of blank) {
    if (meta?.cvs[c.id]) continue;
    removeSavedCV(c.id);
    library.cvs = library.cvs.filter((x) => x.id !== c.id);
  }
  if (!library.cvs.some((c) => c.id === library.active)) library.active = keep;
}

export type Choice = 'device' | 'account' | 'both';

/**
 * The person chose between the two versions of a CV. "device" sends this browser's version,
 * "account" takes the account's, "both" keeps the two as separate CVs.
 */
export function resolveConflict(localId: string, choice: Choice, copyName: (name: string) => string): string[] {
  flushPending();
  const meta = readSync();
  const copy = readConflict(localId);
  const entry = meta?.cvs[localId];
  if (!meta || !copy || !entry) return [];
  const library = loadLibrary();
  const changed: string[] = [];
  if (choice === 'device') {
    // Sent at the next sync, as a change of the account's version.
    meta.cvs[localId] = { ...entry, version: copy.version, hash: '' };
  } else if (choice === 'account') {
    quietly(() => {
      writeRawCV(localId, copy.raw);
      const m = library.cvs.find((c) => c.id === localId);
      if (m) m.name = copy.name;
      saveLibrary(library);
    });
    meta.cvs[localId] = { ...entry, version: copy.version, hash: hashOf(copy.raw, copy.name) };
    changed.push(localId);
  } else {
    // The account's version opens as a CV of its own; this browser's version becomes a new CV in the account.
    const otherId = newId();
    const index = library.cvs.findIndex((c) => c.id === localId);
    const own = library.cvs[index];
    if (own && own.name === copy.name) own.name = copyName(copy.name);
    quietly(() => {
      writeRawCV(otherId, copy.raw);
      library.cvs.splice(index + 1, 0, { id: otherId, name: copy.name, updatedAt: Date.parse(copy.updatedAt) || Date.now(), welcomed: true });
      saveLibrary(library);
    });
    meta.cvs[otherId] = { remote: entry.remote, version: copy.version, hash: hashOf(copy.raw, copy.name) };
    meta.cvs[localId] = { remote: newId(), version: 0, hash: '' };
    changed.push(otherId);
  }
  meta.conflicts = meta.conflicts.filter((c) => c !== localId);
  writeConflict(localId, null);
  writeSync(meta);
  return changed;
}

/**
 * Links CVs of this browser to the account; they are sent at the next sync. `keepHere` are the CVs
 * left unticked at the first choice: they stay on this device only.
 */
export function linkCvs(ids: string[], keepHere: string[] = []) {
  const meta = readSync();
  if (!meta) return;
  for (const id of ids) if (!meta.cvs[id] && readRawCV(id) !== null) meta.cvs[id] = { remote: id, version: 0, hash: '' };
  for (const id of keepHere) if (!ids.includes(id) && !meta.cvs[id] && !meta.deviceOnly.includes(id)) meta.deviceOnly.push(id);
  meta.deviceOnly = meta.deviceOnly.filter((d) => !ids.includes(d));
  meta.chosen = true;
  writeSync(meta);
}

/** Signing out with "remove": only CVs fully saved to the account leave this browser. */
export function removeSyncedFromDevice(): { removed: number; kept: number } {
  flushPending();
  const meta = readSync();
  if (!meta) return { removed: 0, kept: 0 };
  const library = loadLibrary();
  let removed = 0;
  let kept = 0;
  for (const [id, entry] of Object.entries(meta.cvs)) {
    const name = nameOf(library, id);
    const synced = entry.version > 0 && !meta.conflicts.includes(id) && entry.hash === hashOf(readRawCV(id), name);
    if (!synced) {
      kept += 1;
      continue;
    }
    removeSavedCV(id);
    library.cvs = library.cvs.filter((c) => c.id !== id);
    removed += 1;
  }
  if (library.cvs.length === 0) library.cvs.push({ id: newId(), name: '', updatedAt: 0, welcomed: true });
  if (!library.cvs.some((c) => c.id === library.active)) library.active = library.cvs[0]!.id;
  quietly(() => saveLibrary(library));
  return { removed, kept };
}

/** After signing out or deleting the account: every CV here is on this device only. */
export function forgetAccount() {
  const meta = readSync();
  for (const id of meta?.conflicts ?? []) writeConflict(id, null);
  writeSync(null);
}
