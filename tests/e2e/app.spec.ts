import { expect, test } from '@playwright/test';
import { downloadPdf, goToStep, openEmptyEditor, pdfText, skipWelcome } from './helpers';

test('landing opens the editor in one click', async ({ page }) => {
  await page.goto('./en');
  await page.getByTestId('start').click();
  await expect(page.getByRole('heading', { name: 'Contact', level: 2 })).toBeVisible();
});

test('data survives a reload and shows a Saved status', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Zoé Persistante');
  await goToStep(page, 'Skills');
  await page.getByRole('button', { name: 'Add a skill' }).click();
  await page.getByLabel('Skill', { exact: true }).fill('Comptabilité');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await expect(page.getByTestId('save-status')).toContainText('Saved');

  await page.reload();
  // The reload keeps the current step.
  await expect(page.getByLabel('Skill', { exact: true })).toHaveValue('Comptabilité');
  await goToStep(page, 'Contact');
  await expect(page.getByLabel('Full name')).toHaveValue('Zoé Persistante');
});

test('the example never overwrites real data without confirmation', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Real Person');

  // Cancel: data is untouched.
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Try with an example' }).click();
  const dialog = page.getByRole('dialog', { name: 'Replace your CV with the example?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Full name')).toHaveValue('Real Person');
  await expect(page.getByTestId('example-banner')).toHaveCount(0);

  // Escape also cancels.
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Try with an example' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Full name')).toHaveValue('Real Person');

  // Confirm: the example replaces it and is clearly marked.
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Try with an example' }).click();
  await dialog.getByRole('button', { name: 'Replace with example' }).click();
  await expect(page.getByTestId('example-banner')).toBeVisible();
  await expect(page.getByLabel('Full name')).toHaveValue('Jordan Ellis');

  // One click removes it.
  await page.getByRole('button', { name: 'Remove example' }).click();
  await expect(page.getByTestId('example-banner')).toHaveCount(0);
  await expect(page.getByLabel('Full name')).toHaveValue('');
});

test('the example loads without a prompt on an empty CV', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('example-banner')).toBeVisible();
});

test('deleting an entry can be undone', async ({ page }) => {
  await openEmptyEditor(page);
  await goToStep(page, 'Experience');
  await page.getByRole('button', { name: 'Add a job' }).click();
  await page.getByLabel('Job title').fill('Boulanger');
  await page.getByRole('button', { name: 'Delete: Boulanger' }).click();
  await expect(page.getByText('No jobs yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: /Boulanger/ }).first()).toBeVisible();
});

test('invalid JSON import is rejected and keeps current data', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Keep Me');
  await page.getByTestId('import-input').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion": 1, "cv": {"contact": {"fullName": 12}}}'),
  });
  await expect(page.getByRole('alert')).toContainText('Import failed');
  await expect(page.getByLabel('Full name')).toHaveValue('Keep Me');
});

test('export then import restores the same CV', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByRole('button', { name: 'Data and settings' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data (JSON)' }).click();
  const json = await (await dl).path();

  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('');
  expect(await page.evaluate(() => Object.values(localStorage).join('\n'))).not.toContain('Jordan');

  await page.getByTestId('import-input').setInputFiles(json);
  await expect(page.getByLabel('Full name')).toHaveValue('Jordan Ellis');
});

test('validation is inline and never blocks the download', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Test Validation');
  await page.getByLabel('Email').fill('not-an-email');
  await expect(page.getByText('This email address looks incomplete.')).toBeVisible();
  const text = pdfText(await downloadPdf(page));
  expect(text).toContain('Test Validation');
  await expect(page.getByText('Star on GitHub')).toBeVisible();
});

test('no request leaves the site', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;
    if (new URL(url).origin !== origin) foreign.push(url);
  });
  await page.goto('./en');
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(500);
  await page.getByRole('link', { name: 'Start my CV' }).first().click();
  await skipWelcome(page);
  await page.getByTestId('try-example').click();
  await expect(page.getByTestId('preview-pages').locator('canvas').first()).toBeVisible({ timeout: 15_000 });
  // Place suggestions and fonts are bundled: searching and switching fonts stay local.
  await page.getByLabel('City and country').fill('Gand, Belg');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await goToStep(page, 'Design');
  await page.getByRole('radio', { name: 'Merriweather' }).check();
  await downloadPdf(page, { exampleWarning: true });
  for (const step of ['Experience', 'Education', 'Skills', 'Summary', 'Sections', 'Review']) await goToStep(page, step);
  expect(foreign).toEqual([]);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Edit / Preview switch and no horizontal scroll', async ({ page }) => {
    await openEmptyEditor(page);
    await page.getByTestId('try-example').click();
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await noOverflow()).toBe(true);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(page.getByTestId('preview-pages').locator('canvas').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel('Full name')).toBeHidden();
    expect(await noOverflow()).toBe(true);
    await expect(page.getByTestId('download')).toBeVisible();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page.getByLabel('Full name')).toBeVisible();

    await page.goto('./en');
    expect(await noOverflow()).toBe(true);
  });
});
