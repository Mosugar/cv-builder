// One sync at a time across the tabs of this browser: they share the same storage, so two syncs at
// once could each take a decision on what the other is changing. Web Locks where available;
// otherwise a short lease in localStorage that a closed tab cannot hold for long.

const NAME = 'cv-builder:sync';
export const LEASE_KEY = 'cv-builder:sync-lock';
const LEASE_MS = 30_000;
const thisTab = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

interface Locks {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readLease(ls: Storage): { owner: string; until: number } | null {
  try {
    const lease = JSON.parse(ls.getItem(LEASE_KEY) ?? 'null') as { owner?: unknown; until?: unknown } | null;
    return lease && typeof lease.owner === 'string' && typeof lease.until === 'number' ? { owner: lease.owner, until: lease.until } : null;
  } catch {
    return null;
  }
}

function writeLease(ls: Storage, owner: string): boolean {
  try {
    ls.setItem(LEASE_KEY, JSON.stringify({ owner, until: Date.now() + LEASE_MS }));
    return true;
  } catch {
    return false;
  }
}

async function withLease<T>(fn: () => Promise<T>, owner: string): Promise<T> {
  const ls = storage();
  // No storage to share, so no other tab to share it with.
  if (!ls) return fn();
  for (;;) {
    const lease = readLease(ls);
    if (!lease || lease.until < Date.now() || lease.owner === owner) {
      // Storage full: run anyway. The account's version check still stops any overwrite there.
      if (!writeLease(ls, owner)) return fn();
      // Two tabs may write at the same moment: the last write wins, and the other one waits.
      await sleep(40);
      if (readLease(ls)?.owner === owner) break;
    }
    await sleep(150 + Math.random() * 150);
  }
  const renew = setInterval(() => writeLease(ls, owner), LEASE_MS / 3);
  try {
    return await fn();
  } finally {
    clearInterval(renew);
    if (readLease(ls)?.owner === owner) ls.removeItem(LEASE_KEY);
  }
}

/** Runs `fn` when no other tab of this browser is syncing. */
export function withSyncLock<T>(fn: () => Promise<T>, options: { locks?: Locks | null; owner?: string } = {}): Promise<T> {
  const locks = options.locks !== undefined ? options.locks : typeof navigator !== 'undefined' ? ((navigator as { locks?: Locks }).locks ?? null) : null;
  if (locks?.request) return locks.request(NAME, fn);
  return withLease(fn, options.owner ?? thisTab);
}
