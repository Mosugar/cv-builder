import { expect, test, type Page } from '@playwright/test';
import { downloadPdf, flat, pdfText, skipWelcome } from './helpers';

async function freshEditor(page: Page, lang: 'en' | 'fr' = 'en') {
  await page.goto(`./${lang}/editor`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipWelcome(page);
  await page.locator('input[name=fullName]').waitFor();
}

test.describe('French interface', () => {
  test.use({ locale: 'fr-FR' });

  test('a new CV is in French: headings, dates, "Present" and levels', async ({ page }) => {
    await freshEditor(page, 'fr');
    await page.getByLabel('Nom complet').fill('Inès Test');
    await page.getByRole('navigation').getByRole('button', { name: 'Expérience', exact: true }).click();
    await page.getByRole('button', { name: 'Ajouter un poste' }).click();
    await page.getByLabel('Intitulé du poste').fill('Vendeuse');
    await page.getByLabel('Date de début: Année').fill('2024');
    await page.getByLabel('J’occupe toujours ce poste').check();
    await page.getByRole('navigation').getByRole('button', { name: 'Compétences', exact: true }).click();
    await page.getByRole('button', { name: 'Ajouter une langue' }).click();
    await page.getByLabel('Langue', { exact: true }).fill('Anglais');
    await page.getByLabel('Niveau').selectOption('intermediate');
    const t = flat(pdfText(await downloadPdf(page)));
    expect(t).toContain('Expérience professionnelle');
    expect(t).toContain('2024 – Aujourd’hui');
    expect(t).toContain('Anglais – Intermédiaire');
    expect(t).not.toMatch(/Experience|Present|Intermediate/);
  });

  test('the example is the French example', async ({ page }) => {
    await freshEditor(page, 'fr');
    await page.getByTestId('try-example').click();
    await expect(page.getByLabel('Nom complet')).toHaveValue('Élise Garnier');
    const t = flat(pdfText(await downloadPdf(page, { exampleWarning: true })));
    expect(t).toContain('Profil');
    expect(t).toContain('Aujourd’hui');
    expect(t).toContain('Langue maternelle');
  });
});

test.describe('a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('"/" suggests French without choosing for the visitor, and old editor links open the French editor', async ({ page }) => {
    await page.goto('./');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('[data-suggested]')).toHaveAttribute('data-lang', 'fr');
    await expect(page.getByText('Suggéré pour votre navigateur')).toBeVisible();
    await expect(page.getByText('Suggested for your browser')).toBeHidden();
    await page.goto('about:blank');
    await page.goto('./#/editor/skills');
    await expect(page).toHaveURL(/\/fr\/editor#skills$/);
    await expect(page.getByRole('heading', { name: 'Compétences', level: 2 })).toBeVisible();
  });
});

test('switching the interface language changes the address, never an existing CV', async ({ page }) => {
  await freshEditor(page);
  await page.getByLabel('Full name').fill('Address Person');
  await page.getByRole('button', { name: 'FR' }).first().click();
  await expect(page).toHaveURL(/\/fr\/editor$/);
  await expect(page).toHaveTitle('Éditeur – CV Builder');
  await page.reload();
  await expect(page.getByLabel('Nom complet')).toHaveValue('Address Person');
});

test('switching the interface language never changes an existing CV', async ({ page }) => {
  await freshEditor(page);
  await page.getByLabel('Full name').fill('Existing Person');
  await page.getByRole('button', { name: 'FR' }).first().click();
  await expect(page.getByLabel('Nom complet')).toHaveValue('Existing Person');
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();
  const t = flat(pdfText(await downloadPdf(page)));
  expect(t).toContain('Existing Person');
  await page.getByRole('navigation').getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByLabel('Profil professionnel').fill('Hello');
  expect(flat(pdfText(await downloadPdf(page)))).toContain('Summary');
});

test('a language the user picked is kept when the interface changes', async ({ page }) => {
  await freshEditor(page);
  await page.getByRole('radiogroup', { name: 'CV language' }).getByText('Français').click();
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
  await page.getByRole('button', { name: 'FR' }).first().click();
  await page.getByRole('button', { name: 'EN' }).first().click();
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
  // And an untouched empty CV follows the interface.
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipWelcome(page);
  await page.getByRole('button', { name: 'FR' }).first().click();
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR' });

  test('the CV language is visible on the first step, without opening Preview', async ({ page }) => {
    await freshEditor(page, 'fr');
    await expect(page.getByRole('radiogroup', { name: 'Langue du CV' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
  });
});
