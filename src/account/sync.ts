// Brings the CVs of this browser and of the account together. Rules:
// - only linked CVs are sent, and only after a check with the same schema as an import;
// - a CV changed here and in the account is never overwritten: both versions are kept and the
//   person chooses;
// - a CV deleted from the account elsewhere stays here, unlinked;
// - account data that fails the check is left out and changes nothing here;
// - when this browser's storage is full, nothing is recorded as synced, so nothing old is sent.
//
// A sync fetches everything first, then applies every change in one step with no wait in between,
// so an edit made while it downloaded is seen and becomes a conflict. Uploads come last.
import { SCHEMA_VERSION, hasContent, newId } from '../cv/defaults';
import { parseCVFile } from '../cv/schema';
import { flushPending, loadLibrary, quietly, readRawCV, removeSavedCV, saveLibrary, writeRawCV, type Library } from '../cv/storage';
import { hashOf, readConflict, readSync, writeConflict, writeSync, type SyncMeta } from './syncState';

/** About 1 MB, as the database allows. */
export const MAX_CV_BYTES = 1_000_000;
/** As the database allows. */
export const MAX_CVS = 20;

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
  | { kind: 'removedRemotely' | 'invalidRemote' | 'invalidLocal' | 'tooBig' | 'limit' | 'conflict' | 'storageFull'; id: string }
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

/**
 * Replaces one CV and its name in this browser. Either both are saved, or neither: when the list
 * cannot be saved, the CV is put back as it was. Returns false when storage is full.
 */
function replaceLocal(localId: string, raw: string, name: string, updatedAt: string): boolean {
  const before = readRawCV(localId);
  const library = loadLibrary();
  return quietly(() => {
    if (!writeRawCV(localId, raw)) return false;
    const m = library.cvs.find((c) => c.id === localId);
    if (m) {
      m.name = name;
      m.updatedAt = Date.parse(updatedAt) || Date.now();
    }
    if (saveLibrary(library)) return true;
    if (before !== null) writeRawCV(localId, before);
    return false;
  });
}

/**
 * Adds a CV to this browser, after its content was saved; never a CV in the list without its
 * content. Returns false when storage is full.
 */
function addLocal(localId: string, raw: string, name: string, updatedAt: string, at?: number): boolean {
  const library = loadLibrary();
  return quietly(() => {
    if (!writeRawCV(localId, raw)) return false;
    const meta = { id: localId, name, updatedAt: Date.parse(updatedAt) || Date.now(), welcomed: true };
    if (at === undefined) library.cvs.push(meta);
    else library.cvs.splice(at, 0, meta);
    const blank = at === undefined ? blankCvs(library, localId) : [];
    library.cvs = library.cvs.filter((c) => !blank.includes(c.id));
    if (!library.cvs.some((c) => c.id === library.active)) library.active = localId;
    if (!saveLibrary(library)) {
      removeSavedCV(localId);
      return false;
    }
    for (const id of blank) removeSavedCV(id);
    return true;
  });
}

/** Keeps the account's version aside and marks the CV as being in two versions. False when storage is full. */
function markConflict(meta: SyncMeta, localId: string, row: RemoteRow, raw: string): boolean {
  if (!writeConflict(localId, { version: row.version, name: row.name, raw, updatedAt: row.updated_at })) return false;
  if (!meta.conflicts.includes(localId)) meta.conflicts.push(localId);
  return true;
}

/**
 * One full sync. `onChanged` runs in the same step as the changes it reports, so the editor
 * reopens a replaced CV before anything else can happen.
 */
export async function syncOnce(remote: Remote, onChanged: (changed: string[]) => void = () => {}): Promise<SyncResult> {
  flushPending();
  const changed: string[] = [];
  const notices: Notice[] = [];
  const storageFull = (id: string) => {
    if (!notices.some((n) => n.kind === 'storageFull' && n.id === id)) notices.push({ kind: 'storageFull', id });
  };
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

  // Linked CVs still in this browser; the others are unlinked.
  const linked = () =>
    Object.entries(meta.cvs).filter(([localId]) => {
      const here = loadLibrary().cvs.some((c) => c.id === localId) && readRawCV(localId) !== null;
      if (!here) delete meta.cvs[localId];
      return here && !meta.conflicts.includes(localId);
    });

  // 1. Fetch everything that has to come down. Nothing changes here while this waits.
  const rows = await remote.list();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const fetched = new Map<string, RemoteRow | null>();
  for (const [, entry] of linked()) {
    const row = byId.get(entry.remote);
    if (row && row.version > entry.version) fetched.set(entry.remote, await remote.get(entry.remote));
  }
  const known = new Set(Object.values(meta.cvs).map((e) => e.remote));
  const missing = meta.chosen ? rows.filter((r) => !known.has(r.id) && !meta.hidden.includes(r.id)) : [];
  for (const row of missing) fetched.set(row.id, await remote.get(row.id));

  // 2. Apply, in one step: the editor's pending change is saved first, so it is compared too.
  flushPending();
  for (const [localId, entry] of linked()) {
    if (!fetched.has(entry.remote)) continue;
    const full = fetched.get(entry.remote);
    const remoteRaw = full ? rawFromRemote(full.data) : null;
    if (!full || !remoteRaw) {
      notices.push({ kind: 'invalidRemote', id: localId });
      continue;
    }
    const nowRaw = readRawCV(localId);
    const nowName = nameOf(loadLibrary(), localId);
    if (hashOf(nowRaw, nowName) === entry.hash) {
      // Nothing changed here since the last sync: take the account's version.
      if (replaceLocal(localId, remoteRaw, full.name, full.updated_at)) {
        meta.cvs[localId] = { ...entry, version: full.version, hash: hashOf(remoteRaw, full.name) };
        changed.push(localId);
      } else storageFull(localId);
    } else if (sameCv(nowRaw, remoteRaw) && nowName === full.name) {
      meta.cvs[localId] = { ...entry, version: full.version, hash: hashOf(nowRaw, nowName) };
    } else if (markConflict(meta, localId, full, remoteRaw)) {
      notices.push({ kind: 'conflict', id: localId });
    } else storageFull(localId);
  }
  let added = 0;
  for (const row of missing) {
    const full = fetched.get(row.id);
    const remoteRaw = full ? rawFromRemote(full.data) : null;
    if (!full || !remoteRaw) {
      notices.push({ kind: 'invalidRemote', id: row.id });
      continue;
    }
    const taken = loadLibrary().cvs.some((c) => c.id === full.id) || readRawCV(full.id) !== null;
    const localId = taken ? newId() : full.id;
    if (!addLocal(localId, remoteRaw, full.name, full.updated_at)) {
      storageFull(row.id);
      continue;
    }
    meta.cvs[localId] = { remote: full.id, version: full.version, hash: hashOf(remoteRaw, full.name) };
    changed.push(localId);
    added += 1;
  }
  if (added) notices.push({ kind: 'downloaded', count: added });
  if (!save(meta, startIds)) storageFull('');
  if (changed.length) onChanged(changed);

  // 3. Send what changed here, within the account's limit.
  let inAccount = rows.length;
  for (const [localId, entry] of linked()) {
    const row = byId.get(entry.remote);
    if (row && (fetched.has(entry.remote) || row.version !== entry.version)) continue;
    const raw = readRawCV(localId);
    const name = nameOf(loadLibrary(), localId);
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
      if (inAccount >= MAX_CVS) {
        notices.push({ kind: 'limit', id: localId });
        continue;
      }
      const result = await remote.insert(entry.remote, name, payload.data);
      if (result.ok) {
        inAccount += 1;
        meta.cvs[localId] = { remote: entry.remote, version: result.row.version, hash: localHash };
      } else if (result.reason === 'exists') {
        // Saved before from this browser, then unlinked: the same CV is simply linked again.
        const existing = await remote.get(entry.remote);
        const remoteRaw = existing ? rawFromRemote(existing.data) : null;
        if (!existing || !remoteRaw) {
          notices.push({ kind: 'invalidRemote', id: localId });
        } else if (sameCv(readRawCV(localId), remoteRaw) && existing.name === nameOf(loadLibrary(), localId)) {
          meta.cvs[localId] = { remote: entry.remote, version: existing.version, hash: hashOf(readRawCV(localId), nameOf(loadLibrary(), localId)) };
        } else if (markConflict(meta, localId, existing, remoteRaw)) {
          meta.cvs[localId] = { remote: entry.remote, version: existing.version, hash: '' };
          notices.push({ kind: 'conflict', id: localId });
        } else storageFull(localId);
      } else {
        notices.push({ kind: result.reason === 'limit' ? 'limit' : 'invalidLocal', id: localId });
      }
      continue;
    }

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
  }

  if (!save(meta, startIds)) storageFull('');
  return { changed, notices };
}

/**
 * Saves the sync state, keeping what changed in it while the sync ran (a CV linked, cleared or
 * deleted here). False when storage is full: then nothing is recorded as synced, and the next sync
 * compares again rather than sending anything old.
 */
function save(meta: SyncMeta, startIds: Set<string>): boolean {
  const latest = readSync();
  if (!latest || latest.userId !== meta.userId) return true;
  meta.chosen = latest.chosen;
  meta.hidden = [...new Set([...latest.hidden, ...meta.hidden])];
  meta.deviceOnly = [...new Set([...latest.deviceOnly, ...meta.deviceOnly])];
  // Linked while this ran: kept.
  for (const [id, e] of Object.entries(latest.cvs)) if (!startIds.has(id) && !(id in meta.cvs)) meta.cvs[id] = e;
  // Unlinked while this ran ("Clear my data", deleted here): stays unlinked.
  for (const id of latest.deviceOnly) if (!(id in latest.cvs)) delete meta.cvs[id];
  return writeSync(meta);
}

/**
 * A first visit makes one blank CV. When CVs arrive from the account, it is dropped, so the
 * person lands on their own CV. Only CVs with no name, nothing written in them and no link are dropped.
 */
function blankCvs(library: Library, keep: string): string[] {
  const meta = readSync();
  return library.cvs
    .filter((c) => {
      if (c.id === keep || c.name || meta?.cvs[c.id]) return false;
      const raw = readRawCV(c.id);
      if (raw === null) return true;
      try {
        const parsed = parseCVFile(JSON.parse(raw));
        return parsed.ok && !hasContent(parsed.cv);
      } catch {
        return false;
      }
    })
    .map((c) => c.id);
}

export type Choice = 'device' | 'account' | 'both';

/**
 * The person chose between the two versions of a CV. "device" sends this browser's version,
 * "account" takes the account's, "both" keeps the two as separate CVs. When storage is full,
 * nothing changes (`ok` is false) and the CV stays in two versions.
 */
export function resolveConflict(localId: string, choice: Choice, copyName: (name: string) => string): { changed: string[]; ok: boolean } {
  flushPending();
  const meta = readSync();
  const copy = readConflict(localId);
  const entry = meta?.cvs[localId];
  if (!meta || !copy || !entry) return { changed: [], ok: false };
  const failed = { changed: [], ok: false };
  const changed: string[] = [];
  const before = { raw: readRawCV(localId), library: loadLibrary() };
  const undo = () =>
    quietly(() => {
      if (before.raw !== null) writeRawCV(localId, before.raw);
      saveLibrary(before.library);
    });

  if (choice === 'device') {
    // Sent at the next sync, as a change of the account's version.
    meta.cvs[localId] = { ...entry, version: copy.version, hash: '' };
  } else if (choice === 'account') {
    if (!replaceLocal(localId, copy.raw, copy.name, copy.updatedAt)) return failed;
    meta.cvs[localId] = { ...entry, version: copy.version, hash: hashOf(copy.raw, copy.name) };
    changed.push(localId);
  } else {
    // The account's version opens as a CV of its own; this browser's version becomes a new CV in the account.
    const otherId = newId();
    const library = loadLibrary();
    const index = library.cvs.findIndex((c) => c.id === localId);
    const own = library.cvs[index];
    if (own && own.name === copy.name) {
      own.name = copyName(copy.name);
      if (!quietly(() => saveLibrary(library))) return failed;
    }
    if (!addLocal(otherId, copy.raw, copy.name, copy.updatedAt, index + 1)) {
      undo();
      return failed;
    }
    meta.cvs[otherId] = { remote: entry.remote, version: copy.version, hash: hashOf(copy.raw, copy.name) };
    meta.cvs[localId] = { remote: newId(), version: 0, hash: '' };
    changed.push(otherId);
  }
  meta.conflicts = meta.conflicts.filter((c) => c !== localId);
  if (!writeSync(meta)) {
    // Nothing recorded: everything goes back to how it was, still in two versions.
    for (const id of changed) if (id !== localId) removeSavedCV(id);
    undo();
    return failed;
  }
  writeConflict(localId, null);
  return { changed, ok: true };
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
