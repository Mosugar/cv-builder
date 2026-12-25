import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { downloadPdf, goToStep, openEmptyEditor, pdfText } from './helpers';

/** Collects every request that leaves this site, and the requests for the Word code. */
function watch(page: Page) {
  const seen = { outside: [] as string[], word: [] as string[] };
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (['data:', 'blob:'].includes(url.protocol)) return;
    if (url.host !== 'localhost:4173') seen.outside.push(r.url());
    if (/\/assets\/exportDocx-[\w-]+\.js$/.test(url.pathname)) seen.word.push(url.pathname);
  });
  return seen;
}

/** The text of every paragraph of a downloaded Word file. */
function docxText(file: string): string {
  const xml = strFromU8(unzipSync(new Uint8Array(readFileSync(file)))['word/document.xml']!);
  return [...xml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((p) => [...p[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('')).join('\n');
}

async function saveDownload(page: Page, start: () => Promise<void>) {
  const pending = page.waitForEvent('download');
  await start();
  const download = await pending;
  const file = await download.path();
  return { name: download.suggestedFilename(), file, text: docxText(file) };
}

async function fillShortCV(page: Page) {
  await page.getByLabel('Full name').fill('Zoé Martin-Fictive');
  await page.getByLabel(/Job title or headline/).fill('Payroll officer');
  await page.getByLabel('Email').fill('zoe.fictive@example.com');
}

test('the Word file is downloaded from the menu next to the PDF button, and its code loads only then', async ({ page }) => {
  const seen = watch(page);
  await openEmptyEditor(page);
  await fillShortCV(page);
  await expect(page.getByTestId('preview-pages').locator('canvas').first()).toBeVisible({ timeout: 15_000 });
  // The PDF stays one click, and does not load the Word code.
  expect(await downloadPdf(page)).toMatch(/CV-Zoe-Martin-Fictive\.pdf$/);
  expect(seen.word).toEqual([]);

  await page.getByTestId('download-formats').click();
  const menu = page.getByRole('group', { name: 'Other formats' });
  await expect(menu).toContainText('PDF suits most applications. Choose Word only when a recruiter or a website asks for it.');
  await expect(menu).toContainText('In Word, the text uses Arial');
  const word = await saveDownload(page, () => menu.getByRole('button', { name: 'Word (.docx)' }).click());
  expect(word.name).toBe('CV-Zoe-Martin-Fictive.docx');
  expect(word.text.split('\n').slice(0, 3)).toEqual(['Zoé Martin-Fictive', 'Payroll officer', 'zoe.fictive@example.com']);
  await expect(page.getByText('Your Word file has been downloaded.')).toBeVisible();
  expect(seen.word).toHaveLength(1);
  expect(seen.outside).toEqual([]);
});

test('only the download filenames use ASCII spellings of Latin letters', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Søren Łukasz');

  const pdf = await downloadPdf(page);
  expect(pdf).toMatch(/CV-Soren-Lukasz\.pdf$/);
  expect(pdfText(pdf)).toContain('Søren Łukasz');

  await page.getByTestId('download-formats').click();
  const word = await saveDownload(page, () => page.getByRole('button', { name: 'Word (.docx)' }).click());
  expect(word.name).toBe('CV-Soren-Lukasz.docx');
  expect(word.text).toContain('Søren Łukasz');
});

test('the same warning about example content comes first, but not the one about characters the PDF cannot show', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByTestId('download-formats').click();
  await page.getByRole('button', { name: 'Word (.docx)' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Your CV still contains example content');
  const word = await saveDownload(page, () => dialog.getByRole('button', { name: 'Download anyway' }).click());
  expect(word.text).toContain('Jordan Ellis');

  // Arabic script: the PDF warns that its fonts cannot show it; Word shows it with the reader's fonts.
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await page.getByLabel('Full name').fill('Samir Fictif سمير');
  await page.getByTestId('download').click();
  await expect(page.getByRole('dialog')).toContainText('Some characters will be missing from the PDF');
  await page.getByRole('dialog').getByRole('button', { name: 'See in the review' }).click();
  const arabic = await saveDownload(page, async () => {
    await page.getByTestId('download-formats').click();
    await page.getByRole('button', { name: 'Word (.docx)' }).click();
  });
  expect(arabic.text.split('\n')[0]).toBe('Samir Fictif سمير');
});

test('with the keyboard only', async ({ page }) => {
  await openEmptyEditor(page);
  await fillShortCV(page);
  const formats = page.getByTestId('download-formats');
  await formats.focus();
  await page.keyboard.press('Enter');
  const item = page.getByRole('button', { name: 'Word (.docx)' });
  await expect(item).toBeFocused();
  // Escape closes the menu and gives the focus back.
  await page.keyboard.press('Escape');
  await expect(item).toHaveCount(0);
  await expect(formats).toBeFocused();
  await page.keyboard.press('Space');
  await expect(item).toBeFocused();
  const word = await saveDownload(page, () => page.keyboard.press('Enter'));
  expect(word.name).toBe('CV-Zoe-Martin-Fictive.docx');
});

test('from the review step at the bottom of the page', async ({ page }) => {
  await openEmptyEditor(page);
  await fillShortCV(page);
  await goToStep(page, 'Review');
  await page.getByTestId('download-bottom-formats').click();
  const word = await saveDownload(page, () => page.getByRole('button', { name: 'Word (.docx)' }).click());
  expect(word.text).toContain('Zoé Martin-Fictive');
});

test('if the Word file cannot be made, a clear message shows and the CV does not change', async ({ page }) => {
  await openEmptyEditor(page);
  await fillShortCV(page);
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await page.route(/\/assets\/exportDocx-[\w-]+\.js$/, (route) => route.abort());
  await page.getByTestId('download-formats').click();
  await page.getByRole('button', { name: 'Word (.docx)' }).click();
  await expect(page.getByRole('alert')).toContainText('The Word file could not be created. Your CV has not changed.');
  await expect(page.getByTestId('download')).toBeEnabled();
  await expect(page.getByLabel('Full name')).toHaveValue('Zoé Martin-Fictive');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the menu fits the screen and the Word file downloads', async ({ page }) => {
    const seen = watch(page);
    await openEmptyEditor(page);
    await fillShortCV(page);
    await page.getByTestId('download-formats').click();
    const menu = page.getByRole('group', { name: 'Other formats' });
    await expect(menu).toBeVisible();
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const word = await saveDownload(page, () => menu.getByRole('button', { name: 'Word (.docx)' }).click());
    expect(word.name).toBe('CV-Zoe-Martin-Fictive.docx');
    expect(seen.outside).toEqual([]);
  });
});

test('French interface', async ({ page }) => {
  await page.goto('./fr/editor');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('dialog', { name: 'Commençons votre CV' }).getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('textbox', { name: 'Nom complet' }).fill('Zoé Martin-Fictive');
  await page.getByRole('button', { name: 'Autres formats' }).first().click();
  const menu = page.getByRole('group', { name: 'Autres formats' });
  await expect(menu).toContainText('Le PDF convient à la plupart des candidatures. Choisissez Word seulement si un recruteur ou un site le demande.');
  await expect(menu).toContainText('Dans Word, le texte est en Arial');
  const word = await saveDownload(page, () => menu.getByRole('button', { name: 'Word (.docx)' }).click());
  expect(word.name).toBe('CV-Zoe-Martin-Fictive.docx');
  await expect(page.getByText('Votre fichier Word a été téléchargé.')).toBeVisible();
});
