import { expect, test } from '@playwright/test';
import { goToStep, openEmptyEditor } from './helpers';

const titles = (page: import('@playwright/test').Page) => page.locator('li[data-entry] input[name=skill]');

test('undo and redo across several steps with the header buttons', async ({ page }) => {
  await openEmptyEditor(page);
  await goToStep(page, 'Experience');
  await page.getByRole('button', { name: 'Add a job' }).click();
  await page.getByLabel('Job title').fill('Baker');
  await page.getByRole('button', { name: 'Delete: Baker' }).click();
  await expect(page.getByText('No jobs yet.')).toBeVisible();

  const undo = page.getByRole('button', { name: 'Undo last change' });
  const redo = page.getByRole('button', { name: 'Redo last change' });
  await undo.click();
  await expect(page.getByLabel('Job title')).toHaveValue('Baker');
  await undo.click();
  await expect(page.getByLabel('Job title')).toHaveValue('');
  await undo.click();
  await expect(page.getByText('No jobs yet.')).toBeVisible();
  await expect(undo).toBeDisabled();

  await redo.click();
  await redo.click();
  await expect(page.getByLabel('Job title')).toHaveValue('Baker');
  await redo.click();
  await expect(page.getByText('No jobs yet.')).toBeVisible();
  await expect(redo).toBeDisabled();
});

test('keyboard shortcuts undo outside fields, and leave text undo inside fields alone', async ({ page }) => {
  await openEmptyEditor(page);
  await goToStep(page, 'Skills');
  await page.getByRole('button', { name: 'Add a skill' }).click();
  await page.getByLabel('Skill', { exact: true }).fill('Excel');
  await page.getByRole('button', { name: 'Delete: Excel' }).click();
  await expect(titles(page)).toHaveCount(0);

  // Inside a text field, Ctrl/Cmd+Z belongs to the field: the deleted skill must not come back.
  await goToStep(page, 'Contact');
  await page.getByLabel('Full name').click();
  await page.keyboard.press('ControlOrMeta+z');
  await goToStep(page, 'Skills');
  await expect(titles(page)).toHaveCount(0);

  // Outside fields, the shortcut undoes the last change, and Shift redoes it.
  await page.getByRole('heading', { name: 'Skills', level: 2 }).click();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(titles(page)).toHaveCount(1);
  await expect(titles(page)).toHaveValue('Excel');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(titles(page)).toHaveCount(0);
});

test('a double-click on a trash icon deletes only one entry', async ({ page }) => {
  await openEmptyEditor(page);
  await goToStep(page, 'Skills');
  for (const s of ['One', 'Two', 'Three']) {
    await page.getByRole('button', { name: 'Add a skill' }).click();
    await page.locator('li[data-entry]:focus-within input').fill(s);
  }
  await page.getByRole('button', { name: 'Delete: One' }).dblclick();
  await expect(titles(page)).toHaveCount(2);
  await expect(titles(page).first()).toHaveValue('Two');
});

test('the review gives one warning for an empty entry, with a way to delete it', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Ana Test');
  await goToStep(page, 'Experience');
  await page.getByRole('button', { name: 'Add a job' }).click();
  await goToStep(page, 'Review');
  await expect(page.getByText('Empty entry')).toHaveCount(1);
  await expect(page.getByText('Start date missing')).toHaveCount(0);
  await page.getByRole('button', { name: 'Delete this entry' }).click();
  await expect(page.getByText('Empty entry')).toHaveCount(0);
  await goToStep(page, 'Experience');
  await expect(page.getByText('No jobs yet.')).toBeVisible();
});
