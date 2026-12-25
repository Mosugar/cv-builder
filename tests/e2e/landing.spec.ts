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

// A slow or busy device can block the page for more than half a second while the headline fades
// in (here, starting the WebGL dot grid did). The fade must still end on time, not wait for it.
test('the headline is still readable on time when the page is busy while it fades in', async ({ page }) => {
  // At phone width there is no dot grid, so the only long task is the one made here.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('h1 .split-word')) return;
      observer.disconnect();
      const split = performance.now();
      setTimeout(() => {
        const end = performance.now() + 700;
        while (performance.now() < end);
      }, 50);
      // 0.8 s after the fade starts (it lasts 0.52 s, and the page was blocked until 0.75 s), read
      // the headline two frames later, so the animation has drawn at least once since.
      const read = () =>
        ((window as unknown as { faded: number[] }).faded = Array.from(document.querySelectorAll('h1, h1 *'))
          .map((el) => Number(getComputedStyle(el).opacity))
          .filter((o) => o < 0.99));
      const wait = () =>
        performance.now() - split < 800 ? requestAnimationFrame(wait) : requestAnimationFrame(() => requestAnimationFrame(read));
      requestAnimationFrame(wait);
    });
    observer.observe(document, { subtree: true, childList: true });
  });
  await page.goto('./en');
  const faded = await page.waitForFunction(() => (window as unknown as { faded?: number[] }).faded);
  expect(await faded.jsonValue()).toEqual([]);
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
