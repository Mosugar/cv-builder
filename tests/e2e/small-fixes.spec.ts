import { expect, test } from '@playwright/test';
import { goToStep, openEmptyEditor } from './helpers';

test('downloading an empty CV says so and does not ask for a star', async ({ page }) => {
  await openEmptyEditor(page);
  const dl = page.waitForEvent('download');
  await page.getByTestId('download').click();
  await dl;
  await expect(page.getByRole('status').filter({ hasText: 'Your CV is empty' })).toBeVisible();
  await expect(page.getByText('Star on GitHub')).toHaveCount(0);
});

test('notices follow a change of interface language', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await expect(page.getByText('Example loaded.')).toBeVisible();
  await page.getByRole('button', { name: 'FR' }).first().click();
  await expect(page.getByText('Exemple chargé.')).toBeVisible();
});

test('the current step is kept in the address: reload and Back work', async ({ page }) => {
  await openEmptyEditor(page);
  await goToStep(page, 'Education');
  await expect(page).toHaveURL(/\/en\/editor#education$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Education', level: 2 })).toBeVisible();
  await goToStep(page, 'Skills');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Education', level: 2 })).toBeVisible();
});

test('entry cards show dates in the language of the CV', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByRole('radiogroup', { name: 'CV language' }).getByText('Français').click();
  await goToStep(page, 'Experience');
  await page.getByRole('button', { name: 'Add a job' }).click();
  await page.getByLabel('Job title').fill('Vendeur');
  await page.getByLabel('Start date: Month').selectOption('07');
  await page.getByLabel('Start date: Year').fill('2025');
  await expect(page.locator('[data-toggle]').first()).toContainText('juil. 2025');
});

test('arrow keys move through the data menu', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByRole('button', { name: 'Data and settings' }).click();
  const menu = page.getByRole('group', { name: 'Data and settings' });
  await expect(menu.getByRole('button', { name: 'Try with an example' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: 'Export my data (JSON)' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('button', { name: 'Clear my data' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: 'Try with an example' })).toBeFocused();
});
