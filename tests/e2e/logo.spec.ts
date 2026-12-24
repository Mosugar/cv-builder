import { expect, test, type Page } from '@playwright/test';

const visibleLogo = (page: Page) =>
  page
    .locator('header')
    .getByRole('img', { name: 'CV Builder' })
    .first()
    .evaluate((el) => {
      const img = [...el.querySelectorAll('img')].find((i) => i.offsetParent !== null)!;
      const box = el.getBoundingClientRect();
      return { src: img.getAttribute('src'), width: Math.round(box.width), height: Math.round(box.height) };
    });

async function withTheme(page: Page, theme: 'light' | 'dark', path: string) {
  await page.goto('./en');
  await page.evaluate((t) => localStorage.setItem('cv-builder:prefs', JSON.stringify({ theme: t })), theme);
  await page.goto(`.${path}`);
}

test('the logo is named "CV Builder", in the header and the footer, with the wordmark for each theme', async ({ page }) => {
  await withTheme(page, 'light', '/en');
  await expect(page.getByRole('img', { name: 'CV Builder' })).toHaveCount(2);
  expect(await visibleLogo(page)).toEqual({ src: '/logo/wordmark-dark-text.svg', width: 92, height: 30 });
  await withTheme(page, 'dark', '/en');
  expect(await visibleLogo(page)).toEqual({ src: '/logo/wordmark-light-text.svg', width: 92, height: 30 });
});

test('on a narrow editor, only the mark shows, with visible handles in dark mode too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [theme, src] of [
    ['light', '/logo/wordmark-dark-text.svg'],
    ['dark', '/logo/wordmark-light-text.svg'],
  ] as const) {
    await withTheme(page, theme, '/en/editor');
    expect(await visibleLogo(page)).toEqual({ src, width: 31, height: 30 });
  }
});

test('the logo has a fixed size before its files load, so nothing moves', async ({ page }) => {
  // The logo files never arrive.
  await page.route('**/logo/*.svg', () => {});
  await page.goto('./en', { waitUntil: 'domcontentloaded' });
  const box = await page.locator('header').getByRole('img', { name: 'CV Builder' }).boundingBox();
  expect([Math.round(box!.width), Math.round(box!.height)]).toEqual([92, 30]);
});

test('icons and the web manifest are linked from every page and served', async ({ page, request }) => {
  await page.goto('./fr');
  const links = await page.evaluate(() =>
    [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => [l.getAttribute('rel'), l.getAttribute('href')]),
  );
  expect(links).toEqual([
    ['icon', '/favicon.svg'],
    ['icon', '/favicon-32.png'],
    ['apple-touch-icon', '/apple-touch-icon.png'],
    ['manifest', '/site.webmanifest'],
  ]);
  for (const [, href] of links) expect((await request.get(`.${href}`)).status(), href!).toBe(200);
  const manifest = await (await request.get('./site.webmanifest')).json();
  expect(manifest.name).toBe('CV Builder');
  for (const icon of manifest.icons) expect((await request.get(`.${icon.src}`)).status(), icon.src).toBe(200);
});
