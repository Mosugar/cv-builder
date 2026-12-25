import { beforeEach, describe, expect, it } from 'vitest';
import { forgetAccount, linkCvs, removeSyncedFromDevice, resolveConflict, syncOnce, type Remote, type RemoteRow, type WriteResult } from '../../src/account/sync';
import { forgetOnDevice, readConflict, readSync, syncStatus, writeSync } from '../../src/account/syncState';
import { emptyCV } from '../../src/cv/defaults';
import { loadCV, loadLibrary, readRawCV, saveCV, saveLibrary } from '../../src/cv/storage';
import type { CV } from '../../src/cv/types';

/** The account, as the database keeps it: one row per CV, with a version raised on each change. */
class FakeAccount implements Remote {
  rows = new Map<string, RemoteRow>();
  offline = false;
  calls = 0;
  private go() {
    this.calls += 1;
    if (this.offline) throw new Error('offline');
  }
  async list() {
    this.go();
    return [...this.rows.values()].map((r) => ({ id: r.id, name: r.name, version: r.version, updated_at: r.updated_at }));
  }
  async get(id: string) {
    this.go();
    const r = this.rows.get(id);
    return r ? structuredClone(r) : null;
  }
  async insert(id: string, name: string, data: unknown): Promise<WriteResult> {
    this.go();
    if (this.rows.has(id)) return { ok: false, reason: 'exists' };
    const row = { id, name, data: structuredClone(data), version: 1, updated_at: new Date().toISOString() };
    this.rows.set(id, row);
    return { ok: true, row };
  }
  async update(id: string, base: number, name: string, data: unknown): Promise<WriteResult> {
    this.go();
    const r = this.rows.get(id);
    if (!r || r.version !== base) return { ok: false, reason: 'conflict' };
    const row = { ...r, name, data: structuredClone(data), version: r.version + 1, updated_at: new Date().toISOString() };
    this.rows.set(id, row);
    return { ok: true, row };
  }
  async remove(id: string) {
    this.go();
    this.rows.delete(id);
  }
}

/** Each device has its own browser storage; the tests switch between them. */
class Device {
  private store: Record<string, string> = {};
  use<T>(fn: () => T): T {
    localStorage.clear();
    for (const [k, v] of Object.entries(this.store)) localStorage.setItem(k, v);
    try {
      return fn();
    } finally {
      this.save();
    }
  }
  async run<T>(fn: () => Promise<T>): Promise<T> {
    localStorage.clear();
    for (const [k, v] of Object.entries(this.store)) localStorage.setItem(k, v);
    try {
      return await fn();
    } finally {
      this.save();
    }
  }
  private save() {
    this.store = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!]));
  }
}

const USER = 'user-1';
const signIn = (chosen = false) =>
  writeSync({ userId: USER, email: 'zoe@example.com', chosen, cvs: {}, hidden: [], deviceOnly: [], conflicts: [] });

function cvNamed(fullName: string, headline = ''): CV {
  const cv = emptyCV();
  cv.contact.fullName = fullName;
  cv.contact.headline = headline;
  return cv;
}

function addCv(id: string, cv: CV) {
  saveCV(id, cv);
  const lib = loadLibrary();
  lib.active = id;
  saveLibrary(lib);
}

const fullName = (id: string) => loadCV(id).contact.fullName;
const remoteName = (row: RemoteRow | undefined) => ((row?.data as { cv: CV }).cv.contact.fullName);

let account: FakeAccount;
let phone: Device;
let laptop: Device;

beforeEach(() => {
  account = new FakeAccount();
  phone = new Device();
  laptop = new Device();
});

describe('first sign-in', () => {
  it('sends nothing before the person chooses', async () => {
    await laptop.run(async () => {
      addCv('a', cvNamed('Zoé Martin'));
      signIn();
      await syncOnce(account);
    });
    expect(account.rows.size).toBe(0);
  });

  it('sends only the ticked CVs; the others stay on this device, and new CVs are saved later', async () => {
    await laptop.run(async () => {
      addCv('a', cvNamed('Zoé Martin'));
      addCv('b', cvNamed('Private draft'));
      signIn();
      linkCvs(['a'], ['a', 'b']);
      await syncOnce(account);
      expect(syncStatus(readSync(), 'a', '')).toBe('synced');
      expect(syncStatus(readSync(), 'b', '')).toBe('device');
      addCv('c', cvNamed('New after sign-in'));
      await syncOnce(account);
    });
    expect([...account.rows.keys()].sort()).toEqual(['a', 'c']);
  });

  it('a blank CV is not sent until something is written in it', async () => {
    await laptop.run(async () => {
      signIn(true);
      addCv('blank', emptyCV());
      await syncOnce(account);
      expect(account.rows.size).toBe(0);
      saveCV('blank', cvNamed('Now written'));
      await syncOnce(account);
    });
    expect(remoteName(account.rows.get('blank'))).toBe('Now written');
  });
});

describe('two devices', () => {
  beforeEach(async () => {
    await laptop.run(async () => {
      addCv('a', cvNamed('Zoé Martin', 'Accountant'));
      signIn();
      linkCvs(['a'], ['a']);
      await syncOnce(account);
    });
  });

  it('the other device gets the CV, and later changes go both ways', async () => {
    await phone.run(async () => {
      // A first visit's blank CV is dropped when the account's CVs arrive.
      addCv('blank', emptyCV());
      signIn(true);
      const result = await syncOnce(account);
      expect(result.changed).toEqual(['a']);
      expect(fullName('a')).toBe('Zoé Martin');
      expect(loadLibrary().cvs.map((c) => c.id)).toEqual(['a']);
      saveCV('a', cvNamed('Zoé Martin', 'Senior accountant'));
      await syncOnce(account);
    });
    await laptop.run(async () => {
      const result = await syncOnce(account);
      expect(result.changed).toEqual(['a']);
      expect(loadCV('a').contact.headline).toBe('Senior accountant');
      expect(syncStatus(readSync(), 'a', '')).toBe('synced');
    });
  });

  it('a CV changed on both devices keeps both versions until the person chooses', async () => {
    await phone.run(async () => {
      signIn(true);
      await syncOnce(account);
    });
    await phone.run(async () => {
      saveCV('a', cvNamed('Zoé Martin', 'Phone version'));
      await syncOnce(account);
    });
    await laptop.run(async () => {
      saveCV('a', cvNamed('Zoé Martin', 'Laptop version'));
      const result = await syncOnce(account);
      expect(result.notices).toContainEqual({ kind: 'conflict', id: 'a' });
      // Nothing was overwritten, on either side.
      expect(loadCV('a').contact.headline).toBe('Laptop version');
      expect(syncStatus(readSync(), 'a', '')).toBe('conflict');
      expect(JSON.parse(readConflict('a')!.raw).cv.contact.headline).toBe('Phone version');
      await syncOnce(account);
    });
    expect((account.rows.get('a')!.data as { cv: CV }).cv.contact.headline).toBe('Phone version');
  });

  it.each([
    ['device', ['Laptop version'], 'Laptop version'],
    ['account', ['Phone version'], 'Phone version'],
    ['both', ['Laptop version', 'Phone version'], 'Phone version'],
  ] as const)('choosing "%s" after a conflict', async (choice, local, inAccount) => {
    await phone.run(async () => {
      signIn(true);
      await syncOnce(account);
      saveCV('a', cvNamed('Zoé Martin', 'Phone version'));
      await syncOnce(account);
    });
    await laptop.run(async () => {
      saveCV('a', cvNamed('Zoé Martin', 'Laptop version'));
      await syncOnce(account);
      resolveConflict('a', choice, (n) => `${n} (this device)`);
      await syncOnce(account);
      const headlines = loadLibrary().cvs.map((c) => loadCV(c.id).contact.headline).sort();
      expect(headlines).toEqual([...local].sort());
      expect(readSync()!.conflicts).toEqual([]);
    });
    expect((account.rows.get('a')!.data as { cv: CV }).cv.contact.headline).toBe(inAccount);
    if (choice === 'both') expect(account.rows.size).toBe(2);
  });

  it('a CV deleted from the account elsewhere stays here, on this device only, and is not sent again', async () => {
    await account.remove('a');
    await laptop.run(async () => {
      const result = await syncOnce(account);
      expect(result.notices).toContainEqual({ kind: 'removedRemotely', id: 'a' });
      expect(fullName('a')).toBe('Zoé Martin');
      expect(syncStatus(readSync(), 'a', '')).toBe('device');
      saveCV('a', cvNamed('Zoé Martin', 'Edited after'));
      await syncOnce(account);
    });
    expect(account.rows.size).toBe(0);
  });

  it('"Clear my data" and deleting here touch this device only', async () => {
    await laptop.run(async () => {
      forgetOnDevice('a');
      saveCV('a', emptyCV());
      await syncOnce(account);
    });
    expect(remoteName(account.rows.get('a'))).toBe('Zoé Martin');
  });

  it('offline: the change waits on this device and is sent once back online', async () => {
    account.offline = true;
    await laptop.run(async () => {
      saveCV('a', cvNamed('Zoé Martin', 'Written offline'));
      await expect(syncOnce(account)).rejects.toThrow('offline');
      expect(syncStatus(readSync(), 'a', '')).toBe('pending');
      expect(loadCV('a').contact.headline).toBe('Written offline');
    });
    account.offline = false;
    await laptop.run(async () => {
      await syncOnce(account);
      expect(syncStatus(readSync(), 'a', '')).toBe('synced');
    });
    expect((account.rows.get('a')!.data as { cv: CV }).cv.contact.headline).toBe('Written offline');
  });
});

describe('checks both ways', () => {
  it('account data that fails the schema changes nothing here', async () => {
    await laptop.run(async () => {
      addCv('a', cvNamed('Zoé Martin'));
      signIn();
      linkCvs(['a'], ['a']);
      await syncOnce(account);
    });
    const row = account.rows.get('a')!;
    account.rows.set('a', { ...row, version: 9, data: { app: 'cv-builder', schemaVersion: 99, cv: {} } });
    account.rows.set('x', { id: 'x', name: '', version: 1, updated_at: new Date().toISOString(), data: { app: 'cv-builder', schemaVersion: 2, cv: { contact: { fullName: 7 } } } });
    await laptop.run(async () => {
      const result = await syncOnce(account);
      expect(result.notices).toContainEqual({ kind: 'invalidRemote', id: 'a' });
      expect(result.notices).toContainEqual({ kind: 'invalidRemote', id: 'x' });
      expect(fullName('a')).toBe('Zoé Martin');
      expect(readRawCV('x')).toBeNull();
    });
  });

  it('a CV over 1 MB is not sent and stays here', async () => {
    await laptop.run(async () => {
      const big = cvNamed('Big');
      big.experience = Array.from({ length: 100 }, (_, i) => ({ id: `e${i}`, title: 'x', employer: '', city: '', description: 'é'.repeat(5000), start: { month: '', year: '' }, end: { month: '', year: '' }, current: false }));
      big.education = big.experience.map((e) => ({ id: e.id, degree: 'x', school: '', city: '', description: e.description, start: e.start, end: e.end, current: false }));
      addCv('big', big);
      signIn();
      linkCvs(['big'], ['big']);
      const result = await syncOnce(account);
      expect(result.notices).toContainEqual({ kind: 'tooBig', id: 'big' });
    });
    expect(account.rows.size).toBe(0);
  });
});

describe('signing out', () => {
  it('"remove" takes away only the CVs fully saved to the account', async () => {
    await laptop.run(async () => {
      addCv('a', cvNamed('Synced'));
      addCv('b', cvNamed('Changed, not synced'));
      addCv('c', cvNamed('Device only'));
      signIn();
      linkCvs(['a', 'b'], ['a', 'b', 'c']);
      await syncOnce(account);
      saveCV('b', cvNamed('Changed, not synced', 'new line'));
      expect(removeSyncedFromDevice()).toEqual({ removed: 1, kept: 1 });
      forgetAccount();
      expect(loadLibrary().cvs.map((c) => c.id).sort()).toEqual(['b', 'c']);
      expect(readSync()).toBeNull();
    });
  });
});
