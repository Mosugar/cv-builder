import { describe, expect, it } from 'vitest';
import { LEASE_KEY, withSyncLock } from '../../src/account/lock';

/** Runs `n` syncs at once, as from different tabs, and returns the most that ran together. */
async function overlap(run: (fn: () => Promise<void>, tab: string) => Promise<void>, n = 4) {
  let active = 0;
  let most = 0;
  const order: string[] = [];
  await Promise.all(
    Array.from({ length: n }, (_, i) =>
      run(async () => {
        active += 1;
        most = Math.max(most, active);
        order.push(`tab${i}`);
        await new Promise((r) => setTimeout(r, 30));
        active -= 1;
      }, `tab${i}`),
    ),
  );
  return { most, order };
}

/** Web Locks as browsers implement them: one holder at a time, the others queue. */
function fakeLocks() {
  const queues = new Map<string, Promise<unknown>>();
  return {
    request<T>(name: string, callback: () => Promise<T>): Promise<T> {
      const before = queues.get(name) ?? Promise.resolve();
      const run = before.then(callback, callback);
      queues.set(name, run.catch(() => {}));
      return run;
    },
  };
}

describe('one sync at a time across tabs', () => {
  it('with Web Locks', async () => {
    const locks = fakeLocks();
    const { most, order } = await overlap((fn) => withSyncLock(fn, { locks }));
    expect(most).toBe(1);
    expect(order).toHaveLength(4);
  });

  it('without Web Locks: a lease in localStorage', async () => {
    localStorage.clear();
    const { most, order } = await overlap((fn, tab) => withSyncLock(fn, { locks: null, owner: tab }));
    expect(most).toBe(1);
    expect(order.sort()).toEqual(['tab0', 'tab1', 'tab2', 'tab3']);
    expect(localStorage.getItem(LEASE_KEY)).toBeNull();
  });

  it('a lease left by a closed tab expires', async () => {
    localStorage.setItem(LEASE_KEY, JSON.stringify({ owner: 'closed-tab', until: Date.now() - 1 }));
    let ran = false;
    await withSyncLock(async () => void (ran = true), { locks: null, owner: 'me' });
    expect(ran).toBe(true);
  });

  it('the lease is released even when the sync fails', async () => {
    localStorage.clear();
    await expect(withSyncLock(() => Promise.reject(new Error('offline')), { locks: null, owner: 'me' })).rejects.toThrow('offline');
    expect(localStorage.getItem(LEASE_KEY)).toBeNull();
  });
});
