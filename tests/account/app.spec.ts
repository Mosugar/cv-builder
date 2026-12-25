import { strFromU8, unzipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Session } from '@supabase/supabase-js';
import { local, newUser, signInAgain, sql } from './local';

// The optional account in the app, built against the local Supabase. Google cannot be used here,
// so a test signs in with a password and gives the app the same kind of session Google would.

type Seed = Array<{ id: string; fullName: string; headline?: string; name?: string }>;

async function open(page: Page, { session, cvs = [], extra = {} }: { session?: Session; cvs?: Seed; extra?: Record<string, string> } = {}) {
  await page.goto('./en');
  await page.evaluate(
    ({ session, cvs, extra }) => {
      localStorage.clear();
      if (cvs.length) {
        localStorage.setItem('cv-builder:index', JSON.stringify({ active: cvs[0]!.id, cvs: cvs.map((c) => ({ id: c.id, name: c.name ?? '', updatedAt: 1, welcomed: true })) }));
        for (const c of cvs) {
          const cv = { contact: { fullName: c.fullName, headline: c.headline ?? '', email: '', phone: '', location: '' } };
          localStorage.setItem(`cv-builder:cv:${c.id}`, JSON.stringify({ app: 'cv-builder', schemaVersion: 2, cv }));
        }
      }
      if (session) localStorage.setItem('cv-builder:auth', JSON.stringify(session));
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    },
    { session: session ?? null, cvs, extra },
  );
  await page.goto('./en/editor');
}

/** Every request that leaves the app, and whether the account code was loaded. */
function watch(page: Page) {
  const seen = { outside: [] as string[], supabase: [] as string[], accountCode: false, errors: [] as string[] };
  const { url } = local();
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(url)) seen.supabase.push(u);
    else if (/^https?:/.test(u) && !u.startsWith('http://localhost:5174/')) seen.outside.push(u);
    if (/\/assets\/client-[\w-]+\.js$/.test(u)) seen.accountCode = true;
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR/.test(m.text())) seen.errors.push(m.text());
  });
  page.on('pageerror', (e) => seen.errors.push(String(e)));
  return seen;
}

const library = (page: Page) => page.getByRole('dialog', { name: 'My CVs' });
async function openLibrary(page: Page) {
  await page.getByTestId('library-button').click();
  await expect(library(page)).toBeVisible();
}
const rowOf = (page: Page, title: string) => library(page).getByRole('listitem').filter({ hasText: title });
const cloud = (page: Page) => page.getByTestId('cloud-status');
const form = (page: Page) => page.locator('main');

async function rows(user: { client: Awaited<ReturnType<typeof newUser>>['client'] }) {
  const { data } = await user.client.from('cvs').select('id,name,version,data').order('created_at').throwOnError();
  return (data ?? []).map((r) => ({ id: r.id as string, version: r.version as number, fullName: (r.data as { cv: { contact: { fullName: string; headline: string } } }).cv.contact.fullName, headline: (r.data as { cv: { contact: { headline: string } } }).cv.contact.headline }));
}

test('without an account, nothing changes: no account code, no request to Supabase or anywhere else', async ({ page }) => {
  const seen = watch(page);
  await open(page);
  await page.getByRole('dialog', { name: 'Let’s start your CV' }).getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('[name="welcome-fullName"]')).toHaveCount(0);
  await form(page).getByLabel('Full name').fill('Zoé Guest');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await openLibrary(page);
  await expect(library(page).getByTestId('sign-in')).toHaveText('Save to my account');
  await expect(library(page).getByTestId('sync-status')).toHaveCount(0);
  await expect(page.getByTestId('cloud-status')).toHaveCount(0);
  expect(seen.accountCode).toBe(false);
  expect(seen.supabase).toEqual([]);
  expect(seen.outside).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test('"Save to my account" goes to Google with PKCE, and coming back without signing in changes nothing', async ({ page }) => {
  const seen = watch(page);
  await open(page, { cvs: [{ id: 'mine', fullName: 'Zoé Local' }] });
  const authorize = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize'));
  await page.route('**/auth/v1/authorize**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' }));
  await openLibrary(page);
  await library(page).getByTestId('sign-in').click();
  const url = new URL((await authorize).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('code_challenge')).toMatch(/^[\w-]{43,}$/);
  expect(url.searchParams.get('code_challenge_method')).toBe('s256');
  expect(url.searchParams.get('redirect_to')).toBe('http://localhost:5174/en/editor');
  expect(seen.accountCode).toBe(true);

  // Back from Google with an error: a clear message, a clean address, the CV untouched.
  await page.goto('./en/editor?error=access_denied&error_description=Cancelled');
  await expect(page.getByText('Sign-in did not finish. Nothing was changed.')).toBeVisible();
  await expect(page).toHaveURL(/\/en\/editor$/);
  await expect(page.getByLabel('Full name')).toHaveValue('Zoé Local');
  expect(seen.outside).toEqual([]);
});

test('first sign-in: nothing is sent before the choice, then only the ticked CV', async ({ page }) => {
  const user = await newUser();
  await open(page, { session: user.session, cvs: [{ id: 'work', fullName: 'Zoé Work' }, { id: 'secret', fullName: 'Zoé Secret' }] });
  const choice = page.getByRole('dialog', { name: 'Which CVs should be saved to your account?' });
  await expect(choice).toBeVisible();
  await expect(choice.getByRole('checkbox')).toHaveCount(2);
  for (const box of await choice.getByRole('checkbox').all()) await expect(box).not.toBeChecked();
  expect(await rows(user)).toEqual([]);

  await choice.getByLabel('Zoé Work').check();
  await choice.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect.poll(async () => (await rows(user)).map((r) => r.fullName)).toEqual(['Zoé Work']);
  await expect(cloud(page)).toHaveAttribute('data-status', 'synced');

  await openLibrary(page);
  await expect(rowOf(page, 'Zoé Work').getByTestId('sync-status')).toHaveText('In my account');
  await expect(rowOf(page, 'Zoé Secret').getByTestId('sync-status')).toHaveText('This device only');
  await expect(library(page).getByTestId('open-account')).toContainText(user.email);

  // The untouched CV stays on this device even after more changes.
  await rowOf(page, 'Zoé Secret').getByRole('button', { name: /^Zoé Secret/ }).click();
  await page.getByLabel(/Job title or headline/).fill('Still private');
  await expect(cloud(page)).toHaveAttribute('data-status', 'device');
  await page.waitForTimeout(2500);
  expect((await rows(user)).map((r) => r.fullName)).toEqual(['Zoé Work']);

  // A job ad stays on this device.
  expect(JSON.stringify(await rows(user))).not.toContain('job');
});

async function twoDevices(browser: import('@playwright/test').Browser) {
  const user = await newUser();
  const second = await signInAgain(user.email);
  const laptopCtx = await browser.newContext();
  const phoneCtx = await browser.newContext();
  const laptop = await laptopCtx.newPage();
  const phone = await phoneCtx.newPage();
  await open(laptop, { session: user.session, cvs: [{ id: 'cv1', fullName: 'Zoé Martin', headline: 'Accountant' }] });
  await laptop.getByRole('dialog', { name: /Which CVs/ }).getByLabel('Zoé Martin').check();
  await laptop.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect(cloud(laptop)).toHaveAttribute('data-status', 'synced');
  await open(phone, { session: second.session });
  // A first visit opens the welcome questions; they close when the account's CV arrives.
  await expect(phone.getByRole('dialog', { name: 'Let’s start your CV' })).toHaveCount(0);
  await expect(form(phone).getByLabel('Full name')).toHaveValue('Zoé Martin');
  return { user, laptop, phone, laptopCtx, phoneCtx };
}

test('two devices: a CV saved on one appears on the other, and changes go both ways', async ({ browser }) => {
  const { user, laptop, phone, laptopCtx, phoneCtx } = await twoDevices(browser);
  // The phone had no CV of its own: no question, and the blank first CV was replaced.
  await expect(phone.getByRole('dialog', { name: /Which CVs/ })).toHaveCount(0);
  await openLibrary(phone);
  await expect(library(phone).getByRole('listitem')).toHaveCount(1);
  await library(phone).getByRole('button', { name: 'Close' }).first().click();

  await form(phone).getByLabel(/Job title or headline/).fill('Senior accountant');
  await expect.poll(async () => (await rows(user))[0]?.headline).toBe('Senior accountant');
  await expect(cloud(phone)).toHaveAttribute('data-status', 'synced');

  await laptop.reload();
  await expect(form(laptop).getByLabel(/Job title or headline/)).toHaveValue('Senior accountant');
  await laptopCtx.close();
  await phoneCtx.close();
});

test('offline: changes stay on the device, the status says so, and they are sent when back online', async ({ browser }) => {
  const { user, laptop, laptopCtx, phoneCtx } = await twoDevices(browser);
  await laptopCtx.setOffline(true);
  await form(laptop).getByLabel(/Job title or headline/).fill('Written offline');
  await expect(laptop.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await expect(cloud(laptop)).toHaveAttribute('data-status', 'offline');
  await openLibrary(laptop);
  await expect(rowOf(laptop, 'Zoé Martin').getByTestId('sync-status')).toHaveText('Not synced: offline');
  await library(laptop).getByRole('button', { name: 'Close' }).first().click();
  expect((await rows(user))[0]?.headline).toBe('Accountant');

  await laptopCtx.setOffline(false);
  await expect.poll(async () => (await rows(user))[0]?.headline).toBe('Written offline');
  await expect(cloud(laptop)).toHaveAttribute('data-status', 'synced');
  await laptopCtx.close();
  await phoneCtx.close();
});

test('the same CV changed on two devices: both versions are kept and the person chooses', async ({ browser }) => {
  const { user, laptop, phone, laptopCtx, phoneCtx } = await twoDevices(browser);
  await laptopCtx.setOffline(true);
  await form(laptop).getByLabel(/Job title or headline/).fill('Laptop version');
  await expect(cloud(laptop)).toHaveAttribute('data-status', 'offline');

  await form(phone).getByLabel(/Job title or headline/).fill('Phone version');
  await expect.poll(async () => (await rows(user))[0]?.headline).toBe('Phone version');

  await laptopCtx.setOffline(false);
  await expect(laptop.getByTestId('conflict-banner')).toBeVisible();
  await expect(cloud(laptop)).toHaveAttribute('data-status', 'conflict');
  // Nothing was overwritten on either side.
  await expect(form(laptop).getByLabel(/Job title or headline/)).toHaveValue('Laptop version');
  expect((await rows(user))[0]?.headline).toBe('Phone version');

  await laptop.getByTestId('conflict-banner').getByRole('button', { name: 'Choose a version' }).click();
  const dialog = laptop.getByRole('dialog', { name: 'Two versions of this CV' });
  await expect(dialog).toContainText('Laptop version');
  await expect(dialog).toContainText('Phone version');
  await dialog.getByRole('button', { name: 'Keep both, as two CVs' }).click();

  await expect.poll(async () => (await rows(user)).map((r) => r.headline).sort()).toEqual(['Laptop version', 'Phone version']);
  await openLibrary(laptop);
  await expect(library(laptop).getByRole('listitem')).toHaveCount(2);
  await expect(library(laptop).getByTestId('sync-status').first()).toHaveText('In my account');
  await expect(library(laptop).getByTestId('sync-status').nth(1)).toHaveText('In my account');
  await laptopCtx.close();
  await phoneCtx.close();
});

test('signing out asks: "keep" keeps everything; "remove" takes away only CVs fully saved to the account', async ({ page, context }) => {
  const user = await newUser();
  await open(page, { session: user.session, cvs: [{ id: 'saved', fullName: 'Saved CV' }, { id: 'local', fullName: 'Local CV' }] });
  await page.getByRole('dialog', { name: /Which CVs/ }).getByLabel('Saved CV').check();
  await page.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect(cloud(page)).toHaveAttribute('data-status', 'synced');

  const signOut = async () => {
    await openLibrary(page);
    await library(page).getByTestId('open-account').click();
    await page.getByRole('dialog', { name: 'My account' }).getByTestId('account-sign-out').click();
    return page.getByRole('dialog', { name: 'Sign out on this device?' });
  };

  let ask = await signOut();
  await expect(ask.getByTestId('signout-pending')).toHaveCount(0);
  await ask.getByRole('button', { name: 'Keep them on this device' }).click();
  await expect(page.getByText('Signed out. Your CVs on this device were kept.')).toBeVisible();
  await openLibrary(page);
  await expect(library(page).getByRole('listitem')).toHaveCount(2);
  await expect(library(page).getByTestId('sync-status')).toHaveCount(0);
  await expect(library(page).getByTestId('sign-in')).toBeVisible();
  const stored = await page.evaluate(() => Object.keys(localStorage));
  expect(stored).not.toContain('cv-builder:auth');
  expect(stored).not.toContain('cv-builder:sync');
  expect((await rows(user)).map((r) => r.fullName)).toEqual(['Saved CV']);

  // Signed in again on a device with a synced CV, one with a change not synced yet, and one of its own.
  const again = await signInAgain(user.email);
  await open(page, { session: again.session, cvs: [{ id: 'other', fullName: 'Other CV' }, { id: 'mine', fullName: 'Device CV' }] });
  await page.getByRole('dialog', { name: /Which CVs/ }).getByLabel('Other CV').check();
  await page.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect.poll(async () => (await rows(user)).map((r) => r.fullName).sort()).toEqual(['Other CV', 'Saved CV']);
  await expect(cloud(page)).toHaveAttribute('data-status', 'synced');
  await context.setOffline(true);
  await form(page).getByLabel(/Job title or headline/).fill('Not synced yet');
  await expect(cloud(page)).toHaveAttribute('data-status', 'offline');

  ask = await signOut();
  await expect(ask.getByTestId('signout-pending')).toContainText('One CV has changes not saved to your account yet');
  await ask.getByRole('button', { name: 'Remove them from this device' }).click();
  await expect(page.getByText(/Signed out\. One CV was removed from this device; one with changes not synced was kept\./)).toBeVisible();
  await context.setOffline(false);
  await openLibrary(page);
  const titles = await library(page).getByRole('listitem').allTextContents();
  expect(titles.some((x) => x.includes('Other CV'))).toBe(true);
  expect(titles.some((x) => x.includes('Device CV'))).toBe(true);
  expect(titles.some((x) => x.includes('Saved CV'))).toBe(false);
  await library(page).getByRole('button', { name: /^Other CV/ }).click();
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Not synced yet');
});

test('the account page: export everything, delete one CV, delete the account', async ({ page }) => {
  const user = await newUser();
  await open(page, { session: user.session, cvs: [{ id: 'one', fullName: 'Zoé One', name: 'For banks' }, { id: 'two', fullName: 'Zoé Two' }] });
  await page.getByRole('dialog', { name: /Which CVs/ }).getByLabel('For banks').check();
  await page.getByRole('dialog', { name: /Which CVs/ }).getByLabel('Zoé Two').check();
  await page.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect.poll(async () => (await rows(user)).length).toBe(2);

  await openLibrary(page);
  await library(page).getByTestId('open-account').click();
  const account = page.getByRole('dialog', { name: 'My account' });
  await expect(account.getByTestId('account-cvs').getByRole('listitem')).toHaveCount(2);
  await expect(account).toContainText('Job ads pasted in “Compare with a job ad” are never sent');

  const pending = page.waitForEvent('download');
  await account.getByTestId('account-export').click();
  const zip = unzipSync(new Uint8Array(readFileSync(await (await pending).path())));
  const names = Object.keys(zip).sort();
  expect(names).toEqual(['For-banks.json', 'Zoe-Two.json', 'account.json']);
  expect(JSON.parse(strFromU8(zip['For-banks.json']!)).cv.contact.fullName).toBe('Zoé One');
  expect(JSON.parse(strFromU8(zip['account.json']!)).email).toBe(user.email);

  await account.getByRole('button', { name: 'Delete “Zoé Two” from my account' }).click();
  await page.getByRole('dialog', { name: 'Delete this CV from your account?' }).getByRole('button', { name: 'Delete from my account' }).click();
  await expect.poll(async () => (await rows(user)).map((r) => r.fullName)).toEqual(['Zoé One']);
  await expect(account.getByTestId('account-cvs').getByRole('listitem')).toHaveCount(1);
  await account.getByRole('button', { name: 'Close' }).click();
  // The copy on this device stays, on this device only, and is not sent again.
  await openLibrary(page);
  await expect(rowOf(page, 'Zoé Two').getByTestId('sync-status')).toHaveText('This device only');
  await library(page).getByTestId('open-account').click();

  await account.getByTestId('account-delete').click();
  await page.getByRole('dialog', { name: 'Delete your account and everything in it?' }).getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Your account and its CVs were deleted. The CVs on this device were kept.')).toBeVisible();
  expect(sql(`select count(*) from auth.users where id = '${user.id}'`)).toBe('0');
  expect(sql(`select count(*) from public.cvs where user_id = '${user.id}'`)).toBe('0');
  await openLibrary(page);
  await expect(library(page).getByRole('listitem')).toHaveCount(2);
  await expect(library(page).getByTestId('sign-in')).toBeVisible();
});

test('an expired session: nothing on this device is touched, and the status asks to sign in again', async ({ page }) => {
  const user = await newUser();
  // The refresh token is revoked and the access token has expired, as after a long absence.
  const expired = { ...user.session, expires_at: Math.floor(Date.now() / 1000) - 60 };
  await user.client.auth.signOut({ scope: 'global' });
  const sync = JSON.stringify({ userId: user.id, email: user.email, chosen: true, cvs: { cv1: { remote: 'cv1', version: 1, hash: 'old' } }, hidden: [], deviceOnly: [], conflicts: [] });
  await open(page, { session: expired as Session, cvs: [{ id: 'cv1', fullName: 'Zoé Kept', headline: 'Changed while away' }], extra: { 'cv-builder:sync': sync } });
  await expect(cloud(page)).toHaveAttribute('data-status', 'expired');
  await expect(page.getByLabel('Full name')).toHaveValue('Zoé Kept');
  await expect(page.getByLabel(/Job title or headline/)).toHaveValue('Changed while away');
  await openLibrary(page);
  await expect(library(page)).toContainText('Your session ended. Your CVs on this device are untouched.');
  await expect(library(page).getByTestId('sign-in')).toHaveText('Sign in again');
  // The link is kept, so signing in again sends the change.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cv-builder:sync') || 'null')?.cvs?.cv1?.remote)).toBe('cv1');
});

/** A laptop with two CVs saved to the account, "a" open; another device then changed both. */
async function twoCvsChangedElsewhere(page: Page) {
  const user = await newUser();
  await open(page, { session: user.session, cvs: [{ id: 'a', fullName: 'Zoé A', headline: 'Laptop A' }, { id: 'b', fullName: 'Zoé B', headline: 'Laptop B' }] });
  const choice = page.getByRole('dialog', { name: /Which CVs/ });
  await choice.getByLabel('Zoé A').check();
  await choice.getByLabel('Zoé B').check();
  await choice.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect.poll(async () => (await rows(user)).length).toBe(2);
  await expect(cloud(page)).toHaveAttribute('data-status', 'synced');
  for (const id of ['a', 'b']) {
    const cv = { contact: { fullName: `Zoé ${id.toUpperCase()}`, headline: `Phone ${id.toUpperCase()}`, email: '', phone: '', location: '' } };
    await user.client.from('cvs').update({ data: { app: 'cv-builder', schemaVersion: 2, cv } }).eq('id', id).throwOnError();
  }
  // "b" downloads slowly; "a" is fast.
  let releaseB: () => void = () => {};
  const bArrived = new Promise<void>((resolve) => (releaseB = resolve));
  let bRequested: () => void = () => {};
  const bAsked = new Promise<void>((resolve) => (bRequested = resolve));
  await page.route('**/rest/v1/cvs?*', async (route) => {
    const url = decodeURIComponent(route.request().url());
    if (route.request().method() === 'GET' && url.includes('id=eq.b') && url.includes('data')) {
      bRequested();
      await bArrived;
    }
    await route.continue();
  });
  const syncNow = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  return { user, releaseB, bAsked, syncNow };
}

test('slow network: both CVs come down together, and the open one is reopened in place', async ({ page }) => {
  const { user, releaseB, bAsked, syncNow } = await twoCvsChangedElsewhere(page);
  await syncNow();
  await bAsked;
  // While "b" is still on its way, nothing has been replaced, on screen or in storage.
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Laptop A');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => localStorage.getItem('cv-builder:cv:a'))).toContain('Laptop A');
  releaseB();
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Phone A');
  await expect(cloud(page)).toHaveAttribute('data-status', 'synced');
  await openLibrary(page);
  await library(page).getByRole('button', { name: /^Zoé B/ }).click();
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Phone B');
  expect((await rows(user)).map((r) => r.headline)).toEqual(['Phone A', 'Phone B']);
});

test('typing in the open CV during a slow sync becomes a conflict, never an overwrite', async ({ page }) => {
  const { user, releaseB, bAsked, syncNow } = await twoCvsChangedElsewhere(page);
  await syncNow();
  await bAsked;
  await form(page).getByLabel(/Job title or headline/).fill('Typed during the sync');
  releaseB();
  await expect(page.getByTestId('conflict-banner')).toBeVisible();
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Typed during the sync');
  // Later syncs never send it over the other device's version.
  await page.waitForTimeout(2500);
  await syncNow();
  await page.waitForTimeout(1500);
  expect((await rows(user)).map((r) => r.headline)).toEqual(['Phone A', 'Phone B']);
  await openLibrary(page);
  await expect(rowOf(page, 'Zoé A').getByTestId('sync-status')).toHaveText('Two versions');
  await library(page).getByRole('button', { name: /^Zoé B/ }).click();
  await expect(form(page).getByLabel(/Job title or headline/)).toHaveValue('Phone B');
});

test('two tabs: only one syncs at a time, and the other reopens what it changed', async ({ context }) => {
  const user = await newUser();
  const first = await context.newPage();
  await open(first, { session: user.session, cvs: [{ id: 'a', fullName: 'Zoé A', headline: 'One' }] });
  await first.getByRole('dialog', { name: /Which CVs/ }).getByLabel('Zoé A').check();
  await first.getByRole('button', { name: 'Save the ticked CVs' }).click();
  await expect(cloud(first)).toHaveAttribute('data-status', 'synced');
  const second = await context.newPage();
  await second.goto('./en/editor');
  await expect(cloud(second)).toHaveAttribute('data-status', 'synced');

  // Each sync starts by listing the account's CVs; that answer is slowed down.
  const starts: Array<{ tab: string; at: number }> = [];
  for (const [tab, page] of [['first', first], ['second', second]] as const) {
    await page.route('**/rest/v1/cvs?*', async (route) => {
      const url = decodeURIComponent(route.request().url());
      if (route.request().method() === 'GET' && url.includes('order=updated_at')) {
        starts.push({ tab, at: Date.now() });
        await new Promise((r) => setTimeout(r, 1000));
      }
      await route.continue();
    });
  }
  const cv = { contact: { fullName: 'Zoé A', headline: 'Two', email: '', phone: '', location: '' } };
  await user.client.from('cvs').update({ data: { app: 'cv-builder', schemaVersion: 2, cv } }).eq('id', 'a').throwOnError();
  // Both tabs come back online at the same moment, so both want to sync.
  await context.setOffline(true);
  await context.setOffline(false);
  await expect.poll(() => new Set(starts.map((s) => s.tab)).size, { timeout: 15_000 }).toBe(2);
  const [a, b] = [...starts].sort((x, y) => x.at - y.at);
  expect(b!.at - a!.at).toBeGreaterThanOrEqual(950);
  // Both tabs show the new version, without a reload.
  await expect(form(first).getByLabel(/Job title or headline/)).toHaveValue('Two');
  await expect(form(second).getByLabel(/Job title or headline/)).toHaveValue('Two');
});
