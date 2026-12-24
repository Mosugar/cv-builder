import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { goToStep } from './helpers';

// Browser storage captured from the live site (version 1.0) on 2026-12-24: two CVs, one with
// the example, a project, a custom section, a hidden section and another font.
const LIVE: Record<string, string> = JSON.parse(readFileSync('tests/fixtures/live-storage.json', 'utf8'));
const cvs = () => Object.entries(LIVE).filter(([k]) => k.startsWith('cv-builder:cv:'));

async function seed(page: Page) {
  await page.goto('./en');
  await page.evaluate((data) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, LIVE);
}

const stored = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));

test('CVs saved by the live version open with nothing lost', async ({ page }) => {
  await seed(page);
  await page.goto('./en/editor');
  // The last CV opened is the French one.
  await expect(page.getByLabel('Full name')).toHaveValue('Amélie Dupont');
  await expect(page.getByLabel('Email')).toHaveValue('amelie@example.com');
  await expect(page.getByTestId('cv-language')).toHaveValue('fr');

  await page.getByTestId('library-button').click();
  const library = page.getByRole('dialog', { name: 'My CVs' });
  await expect(library.getByRole('listitem')).toHaveCount(2);
  await library.getByRole('button', { name: /^Zoë Ferreira-Łukasz Edited/ }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('Zoë Ferreira-Łukasz');
  await goToStep(page, 'Experience');
  await expect(page.getByText('Open data map')).toBeVisible();
  await goToStep(page, 'Sections');
  await expect(page.getByRole('checkbox', { name: 'Show “Courses and certifications” on the CV' })).not.toBeChecked();
  await goToStep(page, 'Design');
  await expect(page.getByRole('radio', { name: 'Lora' })).toBeChecked();

  // Opening CVs rewrites nothing: every saved CV is still exactly what the live version wrote.
  const after = await stored(page);
  for (const [key, raw] of cvs()) expect(JSON.parse(after[key]!).cv).toEqual(JSON.parse(raw).cv);
});
