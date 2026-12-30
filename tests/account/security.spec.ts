import { expect, test } from '@playwright/test';
import { client, envelope, local, newUser, signInAgain, sql } from './local';

// The database rules, checked with real requests to the local Supabase: two users who must never
// see each other's CVs, and a visitor who is not signed in and must read nothing.

test.describe.configure({ mode: 'parallel' });

test('a visitor who is not signed in can read, add, change and delete nothing', async () => {
  const owner = await newUser('owner');
  await owner.client.from('cvs').insert({ id: 'cv1', name: '', data: envelope('Owner') }).throwOnError();

  const visitor = client();
  const read = await visitor.from('cvs').select('*');
  expect(read.data ?? []).toEqual([]);
  expect(read.error?.code).toBe('42501'); // permission denied: no right at all, not even an empty list
  const added = await visitor.from('cvs').insert({ id: 'x', name: '', data: envelope('Visitor') });
  expect(added.error?.code).toBe('42501');
  const changed = await visitor.from('cvs').update({ name: 'hacked' }).eq('id', 'cv1');
  expect(changed.error?.code).toBe('42501');
  const removed = await visitor.from('cvs').delete().eq('id', 'cv1');
  expect(removed.error?.code).toBe('42501');

  // The owner's CV is untouched.
  const own = await owner.client.from('cvs').select('name,data').eq('id', 'cv1').single().throwOnError();
  expect(own.data!.name).toBe('');
});

test('each user reads and changes only their own CVs', async () => {
  const a = await newUser('a');
  const b = await newUser('b');
  await a.client.from('cvs').insert({ id: 'shared-id', name: 'A', data: envelope('Alice') }).throwOnError();
  // The same CV id in another account is a different CV.
  await b.client.from('cvs').insert({ id: 'shared-id', name: 'B', data: envelope('Bob') }).throwOnError();

  const seenByB = await b.client.from('cvs').select('name').throwOnError();
  expect(seenByB.data).toEqual([{ name: 'B' }]);

  // B cannot change or delete A's CV: the rows are simply not there for B.
  const changed = await b.client.from('cvs').update({ name: 'changed by B' }).eq('user_id', a.id).select().throwOnError();
  expect(changed.data).toEqual([]);
  const removed = await b.client.from('cvs').delete().eq('user_id', a.id).select().throwOnError();
  expect(removed.data).toEqual([]);

  // Nor add a CV in A's name, nor set the owner, the version or the dates.
  const asA = await b.client.from('cvs').insert({ user_id: a.id, id: 'planted', name: '', data: envelope('Planted') });
  expect(asA.error).not.toBeNull();
  const version = await b.client.from('cvs').update({ version: 999 }).eq('id', 'shared-id');
  expect(version.error?.code).toBe('42501');
  const owner = await b.client.from('cvs').update({ user_id: a.id }).eq('id', 'shared-id');
  expect(owner.error?.code).toBe('42501');

  const aRows = await a.client.from('cvs').select('id,name,version').throwOnError();
  expect(aRows.data).toEqual([{ id: 'shared-id', name: 'A', version: 1 }]);
});

test('the version goes up on every change, so two devices cannot overwrite each other unseen', async () => {
  const a = await newUser();
  await a.client.from('cvs').insert({ id: 'cv', name: '', data: envelope('One') }).throwOnError();
  const first = await a.client.from('cvs').update({ data: envelope('Two') }).eq('id', 'cv').eq('version', 1).select('version').throwOnError();
  expect(first.data).toEqual([{ version: 2 }]);
  // A second device still at version 1 changes nothing.
  const stale = await a.client.from('cvs').update({ data: envelope('Stale') }).eq('id', 'cv').eq('version', 1).select('version').throwOnError();
  expect(stale.data).toEqual([]);
});

test('the database refuses data that is not a CV, a CV over 1 MB and a 21st CV', async () => {
  const a = await newUser();
  const notCv = await a.client.from('cvs').insert({ id: 'bad', name: '', data: { hello: 'world' } });
  expect(notCv.error?.code).toBe('23514');
  const badId = await a.client.from('cvs').insert({ id: '../etc', name: '', data: envelope('x') });
  expect(badId.error?.code).toBe('23514');
  const big = await a.client.from('cvs').insert({ id: 'big', name: '', data: envelope('Big', { summary: 'x'.repeat(1_000_001) }) });
  expect(big.error?.code).toBe('23514');

  const rows = Array.from({ length: 20 }, (_, i) => ({ id: `cv${i}`, name: '', data: envelope(`CV ${i}`) }));
  await a.client.from('cvs').insert(rows).throwOnError();
  const extra = await a.client.from('cvs').insert({ id: 'cv20', name: '', data: envelope('One too many') });
  expect(extra.error?.message).toMatch(/Too many CVs/);
});

test('the internal functions cannot be called from the browser', async () => {
  const a = await newUser();
  for (const fn of ['delete_inactive_accounts', 'cvs_limit', 'cvs_touch', 'forget_audit_entries']) {
    const asUser = await a.client.rpc(fn);
    expect(asUser.error).not.toBeNull();
    const asVisitor = await client().rpc(fn);
    expect(asVisitor.error).not.toBeNull();
  }
});

test('a session keeps the IP address and the browser, and signing out on a device deletes that session only', async () => {
  const u = await newUser();
  const other = await signInAgain(u.email);
  const sessions = () => sql(`select count(*) from auth.sessions where user_id = '${u.id}'`);
  expect(sessions()).toBe('2');
  expect(sql(`select count(*) from auth.sessions where user_id = '${u.id}' and ip is not null and user_agent is not null`)).toBe('2');
  // What the app does when someone signs out on this device.
  await other.client.auth.signOut({ scope: 'local' });
  expect(sessions()).toBe('1');
});

test('the audit log cleanup is for the server only, and only once an account is gone', async () => {
  const a = await newUser();
  const asUser = await a.client.rpc('forget_deleted_account', { uid: a.id });
  expect(asUser.error?.code).toBe('42501');
  const asVisitor = await client().rpc('forget_deleted_account', { uid: a.id });
  expect(asVisitor.error?.code).toBe('42501');
  // Even with the owner's rights, it refuses an account that still exists.
  expect(() => sql(`select public.forget_deleted_account('${a.id}')`)).toThrow();
  expect(Number(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${a.id}%'`))).toBeGreaterThan(0);
});

test('"Delete my account" checks the session and deletes only that account and its CVs', async () => {
  const a = await newUser('keep');
  const b = await newUser('leave');
  await a.client.from('cvs').insert({ id: 'a1', name: '', data: envelope('Alice') }).throwOnError();
  await b.client.from('cvs').insert([{ id: 'b1', name: '', data: envelope('Bob') }, { id: 'b2', name: '', data: envelope('Bob 2') }]).throwOnError();

  const { url, key } = local();
  const call = (headers: Record<string, string>) => fetch(`${url}/functions/v1/delete-account`, { method: 'POST', headers: { apikey: key, ...headers } });
  expect((await call({})).status).toBe(401);
  expect((await call({ Authorization: `Bearer ${key}` })).status).toBe(401);
  expect((await call({ Authorization: 'Bearer not-a-token' })).status).toBe(401);

  const done = await call({ Authorization: `Bearer ${b.session.access_token}` });
  expect(done.status).toBe(200);
  expect(sql(`select count(*) from auth.users where id = '${b.id}'`)).toBe('0');
  expect(sql(`select count(*) from public.cvs where user_id = '${b.id}'`)).toBe('0');
  expect(sql(`select count(*) from public.cvs where user_id = '${a.id}'`)).toBe('1');
  // Nothing about the deleted account stays in the auth audit log; the other account's entries do.
  expect(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${b.id}%' or payload::text like '%${b.email}%'`)).toBe('0');
  expect(Number(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${a.id}%'`))).toBeGreaterThan(0);

  // The old session of the deleted account can no longer read anything.
  const after = await b.client.from('cvs').select('id');
  expect(after.data ?? []).toEqual([]);
});

test('accounts unused for 24 months are deleted with their CVs; others are kept', async () => {
  const old = await newUser('old');
  const recent = await newUser('recent');
  const oldButWorking = await newUser('old-but-editing');
  for (const u of [old, recent, oldButWorking]) await u.client.from('cvs').insert({ id: 'cv', name: '', data: envelope(u.email) }).throwOnError();
  const ago = "now() - interval '25 months'";
  for (const u of [old, oldButWorking]) {
    sql(`update auth.users set created_at = ${ago}, last_sign_in_at = ${ago} where id = '${u.id}'`);
    sql(`update auth.sessions set created_at = ${ago}, updated_at = ${ago}, refreshed_at = ${ago} where user_id = '${u.id}'`);
  }
  // Without the trigger, which would set the date to now.
  sql(`set session_replication_role = replica; update public.cvs set updated_at = ${ago} where user_id = '${old.id}'`);

  sql('select private.delete_inactive_accounts()');
  expect(sql(`select count(*) from auth.users where id = '${old.id}'`)).toBe('0');
  expect(sql(`select count(*) from public.cvs where user_id = '${old.id}'`)).toBe('0');
  expect(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${old.id}%'`)).toBe('0');
  expect(sql(`select count(*) from auth.users where id in ('${recent.id}', '${oldButWorking.id}')`)).toBe('2');
});
