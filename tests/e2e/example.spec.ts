import { expect, test } from '@playwright/test';
import { downloadPdf, flat, goToStep, openEmptyEditor, pdfText } from './helpers';

test('"Remove example" keeps what the user wrote and can be undone', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByLabel('Full name').fill('Karim Benhaddou');
  await goToStep(page, 'Experience');
  await page.locator('[data-toggle]').first().click();
  await page.getByLabel('Job title').fill('Maintenance technician');

  await page.getByRole('button', { name: 'Remove example content' }).click();
  await expect(page.getByTestId('example-banner')).toHaveCount(0);
  // The edited job stays with the user's title; the untouched job is gone.
  await expect(page.locator('li[data-entry]')).toHaveCount(1);
  await expect(page.getByLabel('Job title')).toHaveValue('Maintenance technician');
  await expect(page.getByLabel('Employer')).toHaveValue('');
  await goToStep(page, 'Contact');
  await expect(page.getByLabel('Full name')).toHaveValue('Karim Benhaddou');
  // The example's LinkedIn link is gone with the rest of the example.
  await expect(page.getByLabel('Address')).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByLabel('Address')).toHaveValue('linkedin.com/in/example-jordan-ellis');
  await expect(page.getByLabel('Full name')).toHaveValue('Karim Benhaddou');
  await expect(page.getByTestId('example-banner')).toBeVisible();
});

test('the review lists leftover example content with a link to each field', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByLabel('Full name').fill('Karim Benhaddou');
  await goToStep(page, 'Review');
  const group = page.getByRole('region', { name: /Example content still in your CV/ });
  await expect(group).toBeVisible();
  await expect(group.getByRole('button', { name: /Full name/ })).toHaveCount(0);
  await group.getByRole('button', { name: /Links.*Address/ }).click();
  await expect(page.getByLabel('Address')).toBeFocused();

  await goToStep(page, 'Review');
  await page.getByRole('region', { name: /Example content still in your CV/ }).getByRole('button', { name: /Experience.*Employer/ }).first().click();
  await expect(page.getByLabel('Employer')).toBeFocused();
});

test('downloading with example content asks first but never blocks', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByLabel('Full name').fill('Karim Benhaddou');
  await page.getByTestId('download').click();
  const dialog = page.getByRole('dialog', { name: 'Your CV still contains example content' });
  await expect(dialog).toBeVisible();
  const dl = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download anyway' }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe('CV-Karim-Benhaddou.pdf');

  // "Review" closes the warning and opens the review step instead.
  await page.getByTestId('download').click();
  await dialog.getByRole('button', { name: 'Review it first' }).click();
  await expect(page.getByRole('heading', { name: 'Review', level: 2 })).toBeVisible();

  // Once the example is removed, there is no warning.
  await page.getByRole('button', { name: 'Remove example content' }).click();
  const t = flat(pdfText(await downloadPdf(page)));
  expect(t).toContain('Karim Benhaddou');
  expect(t).not.toContain('Jordan');
});

test('the review never says "no problems" while example content remains, and names skills', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('try-example').click();
  await page.getByLabel('Full name').fill('Karim Benhaddou');
  await goToStep(page, 'Review');
  const group = page.getByRole('region', { name: /Example content still in your CV/ });
  await expect(group.getByRole('button', { name: 'Skills › Zendesk' })).toBeVisible();
  await expect(page.getByText(/^No problems found/)).toHaveCount(0);
  await expect(page.getByText('No other problems found.')).toBeVisible();
});
