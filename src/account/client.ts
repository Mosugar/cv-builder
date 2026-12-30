// The optional account, loaded only when someone clicks "Save to my account" or is already signed
// in. Sign-in is with Google only, with PKCE. CVs are saved to the person's own rows, which the
// database lets no one else read.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { strToU8, zipSync } from 'fflate';
import { hasContent } from '../cv/defaults';
import { parseCVFile } from '../cv/schema';
import { LOCAL_CHANGE, loadCV, loadLibrary } from '../cv/storage';
import type { Lang } from '../cv/types';
import { editorPath } from '../site/routes';
import { AUTH_KEY, PENDING_KEY, SUPABASE_KEY, SUPABASE_URL, SYNCED } from './gate';
import { withSyncLock } from './lock';
import { forgetAccount, linkCvs, removeSyncedFromDevice, resolveConflict, syncOnce, type Choice, type Notice, type Remote, type RemoteRow, type WriteResult } from './sync';
import { SYNC_KEY, readSync, writeSync, type SyncMeta } from './syncState';

export interface AccountState {
  phase: 'starting' | 'signedOut' | 'signedIn' | 'expired';
  email: string;
  /** Waiting for the person to choose which CVs of this browser to save. */
  needsChoice: boolean;
  syncing: boolean;
  offline: boolean;
  /** The last sync failed for another reason than the network. */
  failed: boolean;
  lastSync: number;
  notices: Notice[];
  /** Coming back from Google without signing in. */
  signInError: boolean;
}

class OfflineError extends Error {}
/** This browser's storage is full: nothing was changed. */
export class StorageFullError extends Error {}

/** Tells the editor which CVs changed; it reopens the open one at once. */
function announce(changed: string[]) {
  window.dispatchEvent(new CustomEvent(SYNCED, { detail: { changed } }));
}

/** CVs whose synced version changed between two states written by another tab. */
function changedBetween(before: SyncMeta | null, after: SyncMeta | null): string[] {
  if (!after) return [];
  return Object.entries(after.cvs)
    .filter(([id, e]) => before?.cvs[id]?.version !== e.version || before?.cvs[id]?.hash !== e.hash)
    .map(([id]) => id);
}

const SYNC_DELAY = 1500;
const PULL_EVERY = 60_000;

function check<T>(result: { data: T; error: { code?: string; message: string } | null; status: number }): T {
  if (result.error) {
    if (!result.status) throw new OfflineError(result.error.message);
    throw Object.assign(new Error(result.error.message), { code: result.error.code ?? '', status: result.status });
  }
  return result.data;
}

const COLUMNS = 'id,name,version,updated_at';

function remoteFor(client: SupabaseClient): Remote {
  const writeFailed = (e: { code?: string; message: string }): WriteResult => {
    if (e.code === '23505') return { ok: false, reason: 'exists' };
    if (/Too many CVs/.test(e.message)) return { ok: false, reason: 'limit' };
    return { ok: false, reason: 'invalid' };
  };
  return {
    async list() {
      return check(await client.from('cvs').select(COLUMNS).order('updated_at', { ascending: false })) as RemoteRow[];
    },
    async get(id) {
      return check(await client.from('cvs').select(`${COLUMNS},data`).eq('id', id).maybeSingle()) as RemoteRow | null;
    },
    async insert(id, name, data) {
      const result = await client.from('cvs').insert({ id, name, data }).select(COLUMNS).single();
      if (result.error) {
        if (!result.status) throw new OfflineError(result.error.message);
        return writeFailed(result.error);
      }
      return { ok: true, row: result.data as RemoteRow };
    },
    async update(id, base, name, data) {
      const result = await client.from('cvs').update({ name, data }).eq('id', id).eq('version', base).select(COLUMNS);
      if (result.error) {
        if (!result.status) throw new OfflineError(result.error.message);
        return writeFailed(result.error);
      }
      const row = (result.data as RemoteRow[])[0];
      return row ? { ok: true, row } : { ok: false, reason: 'conflict' };
    },
    async remove(id) {
      check(await client.from('cvs').delete().eq('id', id));
    },
  };
}

/** Removes what Google and Supabase add to the address on the way back. */
function cleanAddress() {
  const params = new URLSearchParams(window.location.search);
  let touched = false;
  for (const key of ['code', 'error', 'error_code', 'error_description', 'state']) {
    if (params.has(key)) {
      params.delete(key);
      touched = true;
    }
  }
  if (!touched) return;
  const query = params.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
}

/** CVs of this browser that hold something and are not linked yet: the first sign-in asks about them. */
function unlinkedWithContent(): string[] {
  const meta = readSync();
  return loadLibrary()
    .cvs.filter((c) => !meta?.cvs[c.id])
    .filter((c) => hasContent(loadCV(c.id)))
    .map((c) => c.id);
}

export interface AccountCv {
  id: string;
  name: string;
  title: string;
  updatedAt: string;
  /** The id of the copy in this browser, if there is one. */
  localId: string | null;
}

export class Account {
  private client: SupabaseClient;
  private remote: Remote;
  private state: AccountState = {
    phase: 'starting',
    email: '',
    needsChoice: false,
    syncing: false,
    offline: typeof navigator !== 'undefined' && navigator.onLine === false,
    failed: false,
    lastSync: 0,
    notices: [],
    signInError: false,
  };
  private listeners = new Set<() => void>();
  private timer = 0;
  private running: Promise<void> = Promise.resolve();
  private again = false;
  private leaving = false;
  readonly ready: Promise<void>;

  constructor() {
    this.client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: 'pkce', storageKey: AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    this.remote = remoteFor(this.client);
    this.ready = this.start();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getState = () => this.state;

  private set(patch: Partial<AccountState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  private async start() {
    const params = new URLSearchParams(window.location.search);
    const cancelled = params.has('error');
    const { data } = await this.client.auth.getSession();
    cleanAddress();
    try {
      window.localStorage.removeItem(PENDING_KEY);
    } catch {
      // ignore
    }
    this.client.auth.onAuthStateChange((event) => {
      // Ended by Supabase (expired or revoked), not by the person: nothing here is touched.
      if (event === 'SIGNED_OUT' && !this.leaving && this.state.phase === 'signedIn') this.set({ phase: 'expired' });
    });
    window.addEventListener(LOCAL_CHANGE, this.soon);
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    // Another tab synced: the CVs it replaced are reopened here too.
    window.addEventListener('storage', (e) => {
      if (e.key !== SYNC_KEY) return;
      const parse = (v: string | null) => {
        try {
          return v ? (JSON.parse(v) as SyncMeta) : null;
        } catch {
          return null;
        }
      };
      const changed = changedBetween(parse(e.oldValue), parse(e.newValue));
      if (changed.length) announce(changed);
    });
    document.addEventListener('visibilitychange', this.onVisible);
    window.setInterval(() => {
      if (document.visibilityState === 'visible') this.soon(0);
    }, PULL_EVERY);

    const user = data.session?.user;
    if (!user) {
      this.set({ phase: readSync() ? 'expired' : 'signedOut', signInError: cancelled });
      return;
    }
    let meta = readSync();
    if (!meta || meta.userId !== user.id) {
      // A new account in this browser: nothing is linked yet, and nothing is sent before the person chooses.
      meta = { userId: user.id, email: user.email ?? '', chosen: false, cvs: {}, hidden: [], deviceOnly: [], conflicts: [] };
      writeSync(meta);
    }
    // Nothing here to choose from: the account's CVs simply arrive.
    if (!meta.chosen && unlinkedWithContent().length === 0) linkCvs([]);
    const chosen = readSync()?.chosen === true;
    this.set({ phase: 'signedIn', email: user.email ?? meta.email, needsChoice: !chosen });
    if (chosen) this.soon(0);
  }

  private onOnline = () => {
    this.set({ offline: false });
    this.soon(0);
  };
  private onOffline = () => this.set({ offline: true });
  private onVisible = () => {
    if (document.visibilityState === 'visible') this.soon(0);
  };

  /** Syncs shortly, after a burst of typing. */
  soon = (delay: number | Event = SYNC_DELAY) => {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.sync(), typeof delay === 'number' ? delay : SYNC_DELAY);
  };

  /** One sync at a time; a request during a sync runs right after it. */
  sync(): Promise<void> {
    if (this.state.phase !== 'signedIn' || this.state.needsChoice) return Promise.resolve();
    if (this.state.syncing) {
      this.again = true;
      return this.running;
    }
    this.running = this.run();
    return this.running;
  }

  private async run() {
    this.set({ syncing: true });
    try {
      // One tab at a time; the editor reopens a replaced CV in the same step as the change.
      const result = await withSyncLock(() => syncOnce(this.remote, announce));
      this.set({ offline: false, failed: false, lastSync: Date.now(), notices: result.notices });
    } catch (e) {
      if (e instanceof OfflineError || (typeof navigator !== 'undefined' && navigator.onLine === false)) this.set({ offline: true });
      else if ((e as { status?: number }).status === 401) this.set({ phase: 'expired' });
      else this.set({ failed: true });
    } finally {
      this.set({ syncing: false });
    }
    if (this.again) {
      this.again = false;
      await this.sync();
    }
  }

  /** Leaves for Google. The way back is to the editor in the same language. */
  async signIn(lang: Lang) {
    try {
      window.localStorage.setItem(PENDING_KEY, '1');
    } catch {
      // ignore
    }
    await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + editorPath(lang), queryParams: { prompt: 'select_account' } },
    });
  }

  /** The first choice: which of the CVs shown to save. The others stay on this device only. */
  async choose(ids: string[], shown: string[]) {
    linkCvs(ids, shown);
    this.set({ needsChoice: false });
    await this.sync();
  }

  /** "Save to my account" for one CV. */
  async link(id: string) {
    linkCvs([id]);
    await this.sync();
  }

  /** Throws StorageFullError when this browser's storage is full; then nothing changed. */
  async resolve(localId: string, choice: Choice, copyName: (name: string) => string) {
    await this.running;
    const result = await withSyncLock(async () => {
      const r = resolveConflict(localId, choice, copyName);
      if (r.changed.length) announce(r.changed);
      return r;
    });
    if (!result.ok) throw new StorageFullError();
    this.set({ notices: [] });
    await this.sync();
  }

  /** Signing out, keeping or removing the account's CVs in this browser. */
  async signOut(removeHere: boolean): Promise<{ removed: number; kept: number }> {
    await this.running;
    this.leaving = true;
    const result = removeHere ? removeSyncedFromDevice() : { removed: 0, kept: 0 };
    forgetAccount();
    await this.client.auth.signOut({ scope: 'local' });
    this.set({ phase: 'signedOut', email: '', needsChoice: false, notices: [] });
    announce([]);
    this.leaving = false;
    return result;
  }

  /** The account's CVs, for the account page. */
  async list(): Promise<AccountCv[]> {
    // Only the name on each CV is read here, not the whole CV.
    const rows = check(await this.client.from('cvs').select(`${COLUMNS},fullName:data->cv->contact->>fullName`).order('updated_at', { ascending: false })) as Array<RemoteRow & { fullName: string | null }>;
    const meta = readSync();
    const local = new Map(Object.entries(meta?.cvs ?? {}).map(([localId, e]) => [e.remote, localId]));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      title: r.name || (r.fullName ?? '').trim(),
      updatedAt: r.updated_at,
      localId: local.get(r.id) ?? null,
    }));
  }

  /** Deletes one CV from the account. Its copy in this browser, if any, stays here, unlinked. */
  async deleteFromAccount(remoteId: string) {
    await this.running;
    await this.remote.remove(remoteId);
    const meta = readSync();
    if (meta) {
      for (const [localId, e] of Object.entries(meta.cvs)) if (e.remote === remoteId) delete meta.cvs[localId];
      meta.hidden = meta.hidden.filter((h) => h !== remoteId);
      writeSync(meta);
    }
  }

  /** Downloads to this browser an account CV that was removed from it. */
  async bringBack(remoteId: string) {
    const meta = readSync();
    if (!meta) return;
    meta.hidden = meta.hidden.filter((h) => h !== remoteId);
    writeSync(meta);
    await this.sync();
  }

  /** Every CV of the account in one ZIP file, each in the format "Import JSON" reads. */
  async exportAll(): Promise<Blob> {
    const rows = check(await this.client.from('cvs').select('id,name,version,created_at,updated_at,data').order('updated_at')) as Array<RemoteRow & { created_at: string }>;
    const used = new Set<string>();
    const files: Record<string, Uint8Array> = {};
    for (const r of rows) {
      const parsed = parseCVFile(r.data);
      const title = (r.name || (parsed.ok ? parsed.cv.contact.fullName : '') || 'CV').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'CV';
      let file = `${title}.json`;
      for (let n = 2; used.has(file); n++) file = `${title}-${n}.json`;
      used.add(file);
      files[file] = strToU8(JSON.stringify({ ...(r.data as object), exportedAt: new Date().toISOString() }, null, 2));
    }
    files['account.json'] = strToU8(
      JSON.stringify(
        {
          app: 'cv-builder',
          exportedAt: new Date().toISOString(),
          email: this.state.email,
          cvs: rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, updatedAt: r.updated_at })),
        },
        null,
        2,
      ),
    );
    return new Blob([zipSync(files)], { type: 'application/zip' });
  }

  /** Deletes the account and every CV saved in it, on the server. CVs in this browser stay here. */
  async deleteAccount(): Promise<boolean> {
    await this.running;
    const { error } = await this.client.functions.invoke('delete-account', { method: 'POST' });
    if (error) return false;
    this.leaving = true;
    forgetAccount();
    await this.client.auth.signOut({ scope: 'local' });
    this.set({ phase: 'signedOut', email: '', needsChoice: false, notices: [] });
    announce([]);
    this.leaving = false;
    return true;
  }
}

let instance: Account | null = null;
export function getAccount(): Account {
  instance ??= new Account();
  return instance;
}
