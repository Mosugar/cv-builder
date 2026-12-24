import { expect, test } from '@playwright/test';

test('the headline is fully readable well under a second after it appears', async ({ page }) => {
  await page.goto('./en');
  await page.locator('h1').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(750);
  const faded = await page.evaluate(() =>
    Array.from(document.querySelectorAll('h1, h1 *'))
      .map((el) => Number(getComputedStyle(el).opacity))
      .filter((o) => o < 0.99),
  );
  expect(faded).toEqual([]);
});

test('the CV sketch shows a full page, not a mostly empty sheet', async ({ page }) => {
  await page.goto('./en');
  const sheet = page.getByTestId('specimen');
  for (const heading of ['Summary', 'Experience', 'Education', 'Skills', 'Languages']) {
    await expect(sheet.getByText(heading, { exact: true })).toBeVisible();
  }
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('the "ATS-friendly" band stays dark instead of a bright block', async ({ page }) => {
    await page.goto('./en');
    const rgb = await page
      .locator('section[aria-labelledby="ats"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number));
    const luminance = (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!) / 255;
    expect(luminance).toBeLessThan(0.25);
  });
});
