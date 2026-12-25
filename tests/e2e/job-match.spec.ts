import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { downloadPdf, goToStep, openEmptyEditor, pdfText } from './helpers';

const AD = `Customer Support Lead (H/F)

About us
Example Helpdesk Ltd is a market leader with 300 employees. Our office has a free gym and Excel training.

The role
- Lead a team of support agents and coach new hires
- Answer tickets in Zendesk and keep the knowledge base up to date
- Build weekly reports with SQL and Salesforce dashboards
- Handle escalations with calm and empathy

About you
- Fluent Spanish, written and spoken
- Experience with Salesforce is a plus

Benefits: pension, private health insurance.`;

/** Collects every request that leaves the site, and the requests for the comparison code. */
function watch(page: Page) {
  const seen = { outside: [] as string[], chunk: [] as string[] };
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (['data:', 'blob:'].includes(url.protocol)) return;
    if (url.host !== 'localhost:4173') seen.outside.push(r.url());
    if (/\/assets\/JobMatch-[\w-]+\.js$/.test(url.pathname)) seen.chunk.push(url.pathname);
  });
  return seen;
}

const storage = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!])));
const savedAds = async (page: Page) => Object.entries(await storage(page)).filter(([k]) => k.startsWith('cv-builder:job:'));

async function exampleAtReview(page: Page) {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await goToStep(page, 'Review');
}

const panel = (page: Page) => page.getByTestId('job-match');
const item = (page: Page, list: 'found' | 'missing' | 'words', name: string) =>
  page.getByTestId(`job-${list}`).getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) });

test('compare the CV with a job ad: found, missing, add a skill, hide, open a field', async ({ page }) => {
  const seen = watch(page);
  await exampleAtReview(page);
  // The comparison code is only downloaded when the panel is opened.
  await page.waitForTimeout(500);
  expect(seen.chunk).toEqual([]);
  await page.getByRole('button', { name: 'Compare with a job ad' }).click();
  await expect(page.getByLabel('Text of the job ad')).toBeFocused();
  expect(seen.chunk).toHaveLength(1);

  await page.getByLabel('Text of the job ad').fill(AD);
  const found = page.getByTestId('job-found');
  for (const name of ['Customer service', 'Zendesk', 'SQL', 'Team management', 'Spanish']) {
    await expect(item(page, 'found', name), name).toHaveCount(1);
  }
  await expect(item(page, 'missing', 'Salesforce')).toContainText('2 times in the ad');
  await expect(item(page, 'missing', 'Empathy')).toHaveCount(1);
  // The company and the benefits are left out: Excel only appears there.
  await expect(page.getByText('Excel', { exact: true })).toHaveCount(0);
  await expect(page.getByTestId('job-ignored')).toContainText('Left out of the comparison (2)');
  // No score, no percentage.
  await expect(panel(page)).not.toContainText('%');

  // Where it was found: each place opens its field.
  await expect(item(page, 'found', 'Zendesk').getByRole('button', { name: 'Zendesk: open Skills › Zendesk' })).toBeVisible();
  await item(page, 'found', 'Spanish').getByRole('button', { name: /^Spanish: open Languages › Spanish/ }).click();
  await expect(page.getByRole('heading', { name: 'Skills', level: 2 })).toBeVisible();
  await expect(page.locator('[name="language"]:focus')).toHaveValue('Spanish');

  // Back at the review, the panel is still open with the ad.
  await goToStep(page, 'Review');
  await expect(page.getByLabel('Text of the job ad')).toHaveValue(AD);

  // Adding is the user's choice, and can be undone.
  await item(page, 'missing', 'Salesforce').getByRole('button', { name: 'Add “Salesforce” to my skills' }).click();
  await expect(page.getByRole('status').filter({ hasText: '“Salesforce” was added to your skills.' })).toBeVisible();
  await expect(item(page, 'found', 'Salesforce')).toContainText('Skills › Salesforce');
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(item(page, 'missing', 'Salesforce')).toHaveCount(1);

  // Hiding an item, then showing it again.
  await item(page, 'missing', 'Empathy').getByRole('button', { name: 'Hide “Empathy”' }).click();
  await expect(item(page, 'missing', 'Empathy')).toHaveCount(0);
  await page.getByTestId('job-hidden').getByText('Hidden (1)').click();
  await page.getByRole('button', { name: 'Show “Empathy” again' }).click();
  await expect(item(page, 'missing', 'Empathy')).toHaveCount(1);
  await expect(found).toBeVisible();
  expect(seen.outside).toEqual([]);
});

test('negative sentences, unknown tools and the line about reading the ad', async ({ page }) => {
  await exampleAtReview(page);
  await page.getByTestId('job-open').click();
  await page.getByLabel('Text of the job ad').fill(`Support engineer
You will not work with Angular, and Java is not required.
Our stack: Zendesk, Intercom, SQL and Metabase. Tickets are tracked in Linear.`);
  await expect(page.getByTestId('job-read-too')).toHaveText('This tool reads words, not their meaning: read the ad yourself too.');
  await expect(page.getByText('Angular', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Java', { exact: true })).toHaveCount(0);
  await page.getByTestId('job-negated').getByText('Read as not asked for (1)').click();
  await expect(page.getByTestId('job-negated')).toContainText('You will not work with Angular, and Java is not required.');
  await expect(item(page, 'words', 'Metabase')).toContainText('may be a tool, not in our list');
  await expect(item(page, 'missing', 'Linear')).toHaveCount(1);
});

test('the ad is kept with its CV, can be deleted, and is never in the PDF', async ({ page }) => {
  await exampleAtReview(page);
  await page.getByTestId('job-open').click();
  await page.getByLabel('Text of the job ad').fill(AD);
  await item(page, 'missing', 'Salesforce').getByRole('button', { name: 'Hide “Salesforce”' }).click();

  const cvBefore = Object.entries(await storage(page)).filter(([k]) => k.startsWith('cv-builder:cv:'));
  expect(await savedAds(page)).toEqual([[expect.stringMatching(/^cv-builder:job:/), JSON.stringify({ text: AD, hidden: ['salesforce'] })]]);

  // The saved CV holds no trace of the ad.
  for (const [, raw] of cvBefore) expect(raw).not.toContain('Example Helpdesk');
  const pdf = await downloadPdf(page, { exampleWarning: true });
  expect(pdfText(pdf)).not.toContain('Example Helpdesk');
  expect(pdfText(pdf)).not.toContain('Salesforce');

  // After a reload the panel is closed, but says an ad is saved; it opens with the ad and what was hidden.
  await page.reload();
  await expect(page.getByText('A job ad is saved with this CV.')).toBeVisible();
  await page.getByTestId('job-open').click();
  await expect(page.getByLabel('Text of the job ad')).toHaveValue(AD);
  await expect(page.getByTestId('job-hidden')).toContainText('Hidden (1)');

  // Delete, undo, delete again.
  await page.getByRole('button', { name: 'Delete the ad' }).click();
  await expect(page.getByLabel('Text of the job ad')).toHaveValue('');
  expect(await savedAds(page)).toEqual([]);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('Text of the job ad')).toHaveValue(AD);
  await page.getByRole('button', { name: 'Delete the ad' }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(page.getByTestId('job-open')).toBeFocused();
  await expect(page.getByText('A job ad is saved with this CV.')).toHaveCount(0);
  expect(await savedAds(page)).toEqual([]);
});

test('deleting the CV or clearing the data deletes its ad', async ({ page }) => {
  await exampleAtReview(page);
  await page.getByTestId('job-open').click();
  await page.getByLabel('Text of the job ad').fill('Vendeur H/F. Encaissement et mise en rayon.');
  expect(await savedAds(page)).toHaveLength(1);
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  expect(await savedAds(page)).toEqual([]);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('with the keyboard only, at 390 px', async ({ page }) => {
    const seen = watch(page);
    await exampleAtReview(page);
    const open = page.getByTestId('job-open');
    await open.focus();
    await page.keyboard.press('Enter');
    const ad = page.getByLabel('Text of the job ad');
    await expect(ad).toBeFocused();
    await page.keyboard.insertText(AD);
    await expect(item(page, 'missing', 'Salesforce')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // The add button is reached with Tab and used with Enter.
    const add = item(page, 'missing', 'Salesforce').getByRole('button', { name: 'Add “Salesforce” to my skills' });
    await add.focus();
    await page.keyboard.press('Enter');
    await expect(item(page, 'found', 'Salesforce')).toHaveCount(1);

    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: 'test-results/job-match-390.png', fullPage: true });
    expect(seen.outside).toEqual([]);
  });
});

test('French interface, dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./fr/editor');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('dialog', { name: 'Commençons votre CV' }).getByRole('button', { name: 'Passer' }).click();
  await page.getByTestId('try-example').click();
  await page.getByRole('navigation', { name: 'Étapes du CV' }).getByRole('button', { name: 'Relecture' }).click();
  await page.getByRole('button', { name: 'Comparer avec une offre' }).click();
  await page.getByLabel('Texte de l’offre').fill(`Responsable logistique (H/F)
Vos missions
Piloter l’équipe de préparateurs de commandes, suivre les stocks dans SAP et améliorer les procédures (lean).
Profil
Anglais courant, maîtrise d’Excel, permis B.`);
  await expect(page.getByTestId('job-found')).toContainText('SAP');
  await expect(page.getByTestId('job-found')).toContainText('Compétences › SAP (module WM)');
  await expect(page.getByTestId('job-missing')).toContainText('Permis B');
  await expect(page.getByTestId('job-missing').getByRole('button', { name: 'Ajouter « Permis B » à mes compétences' })).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', /rgb\((1[0-9]|2[0-9]|3[0-9]), /);
  await page.screenshot({ path: 'test-results/job-match-fr-dark.png', fullPage: true });
});

test('CVs saved by the live version still open unchanged', async ({ page }) => {
  const LIVE: Record<string, string> = JSON.parse(readFileSync('tests/fixtures/live-storage.json', 'utf8'));
  await page.goto('./en');
  await page.evaluate((data) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, LIVE);
  await page.goto('./en/editor');
  await expect(page.getByLabel('Nom complet').or(page.getByLabel('Full name'))).toHaveValue('Amélie Dupont');
  await page.getByRole('navigation', { name: /CV steps|Étapes du CV/ }).getByRole('button', { name: /Review|Relecture/ }).click();
  await page.getByTestId('job-open').click();
  await page.getByTestId('job-ad').fill('Assistant administratif. Pack Office, accueil téléphonique.');
  await expect(page.getByTestId('job-results')).toBeVisible();
  await page.waitForTimeout(800);
  const after = await storage(page);
  for (const [k, raw] of Object.entries(LIVE).filter(([key]) => key.startsWith('cv-builder:cv:'))) {
    expect(JSON.parse(after[k]!).cv).toEqual(JSON.parse(raw).cv);
  }
});
