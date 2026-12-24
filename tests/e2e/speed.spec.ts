import { expect, test, type Page } from '@playwright/test';
import { skipWelcome } from './helpers';

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

/** Holds back any script that contains the PDF engine, to prove the form never waits for it. */
async function delayPdfEngine(page: Page, ms: number) {
  await page.route('**/assets/*.js', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes('registerHyphenationCallback')) await new Promise((r) => setTimeout(r, ms));
    await route.fulfill({ response, body });
  });
}

test('the form is usable before the PDF engine has loaded', async ({ page }) => {
  await delayPdfEngine(page, 5000);
  await page.goto('./en');
  const start = Date.now();
  await page.goto('./en/editor');
  await skipWelcome(page);
  await page.locator('input[name=fullName]').fill('Fast Form', { timeout: 2500 });
  expect(Date.now() - start).toBeLessThan(2500);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the review shows the page count without opening Preview, with a loading state first', async ({ page }) => {
    await delayPdfEngine(page, 2500);
    await page.goto('./en/editor');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipWelcome(page);
    await page.locator('input[name=fullName]').fill('Count Pages');
    await page.getByRole('button', { name: 'Review', exact: true }).click();
    await expect(page.getByTestId('page-count')).toContainText('Counting pages');
    await expect(page.getByTestId('page-count')).toContainText('1 page', { timeout: 15000 });
    await expect(page.getByTestId('preview-pages')).toBeHidden();
  });
});
