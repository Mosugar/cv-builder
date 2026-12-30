import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { skipWelcome } from './helpers';

const SITE = 'https://cv-ats-gratuit.vercel.app';
const OLD = 'https://cv-builder-six-nu.vercel.app';

const PAGES = [
  '/',
  '/fr',
  '/en',
  '/fr/editor',
  '/en/editor',
  '/fr/tester-cv-ats',
  '/en/ats-cv-check',
  '/fr/cv-alternance',
  '/fr/cv-etudiant-sans-experience',
  '/fr/cv-ats',
  '/en/ats-friendly-resume',
  '/fr/confidentialite',
  '/en/privacy',
];
const GUIDES = PAGES.slice(7, 11);
const NOINDEX = ['/fr/editor', '/en/editor'];

interface Head {
  lang: string;
  title: string;
  description: string;
  h1: string[];
  canonical: string | null;
  robots: string | null;
  alternates: Array<{ hreflang: string; href: string }>;
  ogImage: string | null;
  ogImageAlt: string | null;
  twitterImage: string | null;
  ogLocaleAlternates: string[];
  jsonLd: unknown[];
  links: string[];
  resources: string[];
  moduleScripts: number;
}

/** Reads a page as served, with JavaScript off: only the static HTML counts. */
async function read(browser: Browser, path: string): Promise<Head & { page: Page }> {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const response = await page.goto(`.${path}`);
  expect(response?.status(), path).toBe(200);
  const head = await page.evaluate(() => {
    const attr = (sel: string, name: string) => document.querySelector(sel)?.getAttribute(name) ?? null;
    return {
      lang: document.documentElement.lang,
      title: document.title,
      description: attr('meta[name=description]', 'content') ?? '',
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent ?? ''),
      canonical: attr('link[rel=canonical]', 'href'),
      robots: attr('meta[name=robots]', 'content'),
      alternates: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => ({ hreflang: l.getAttribute('hreflang')!, href: l.getAttribute('href')! })),
      ogImage: attr('meta[property="og:image"]', 'content'),
      ogImageAlt: attr('meta[property="og:image:alt"]', 'content'),
      twitterImage: attr('meta[name="twitter:image"]', 'content'),
      ogLocaleAlternates: [...document.querySelectorAll('meta[property="og:locale:alternate"]')].map((m) => m.getAttribute('content')!),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!),
      // Everything the page loads by itself, as opposed to links people may follow.
      resources: [
        ...[...document.querySelectorAll('script[src], img[src], iframe[src], source[src]')].map((e) => e.getAttribute('src')!),
        ...[...document.querySelectorAll('link[href]')].filter((l) => !['canonical', 'alternate'].includes(l.getAttribute('rel')!)).map((l) => l.getAttribute('href')!),
      ],
      moduleScripts: document.querySelectorAll('script[type=module]').length,
    };
  });
  return { ...head, page };
}

test.describe('static HTML, read without JavaScript', () => {
  test('every page has its own title, description, one H1, the right lang and a canonical address', async ({ browser }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const path of PAGES) {
      const h = await read(browser, path);
      expect(h.title, path).not.toBe('');
      expect(h.description.length, path).toBeGreaterThan(50);
      expect(h.h1, path).toHaveLength(path.endsWith('/editor') ? 0 : 1);
      expect(h.canonical, path).toBe(SITE + path);
      expect(h.lang, path).toBe(path.startsWith('/fr') ? 'fr' : 'en');
      expect(h.ogImage, path).toBe(`${SITE}/og-${path.startsWith('/fr') ? 'fr' : 'en'}.png`);
      expect(h.twitterImage, path).toBe(h.ogImage);
      expect(h.ogImageAlt, path).toContain(path.startsWith('/fr') ? 'Un CV clair' : 'A clear CV');
      expect(h.robots, path).toBe(NOINDEX.includes(path) ? 'noindex' : null);
      titles.add(h.title);
      descriptions.add(h.description);
      // No request to another site, from any page.
      for (const r of h.resources) expect(r.startsWith('/') && !r.startsWith('//'), `${path}: ${r}`).toBe(true);
      await h.page.context().close();
    }
    expect(titles.size).toBe(PAGES.length);
    expect(descriptions.size).toBe(PAGES.length);
  });

  test('the home pages have their own titles, also used for social previews', async ({ browser }) => {
    const titles: Record<string, string> = {
      '/fr': 'Créer un CV gratuit compatible ATS, sans inscription',
      '/en': 'Free ATS-friendly CV builder, no sign-up',
    };
    for (const [path, title] of Object.entries(titles)) {
      const h = await read(browser, path);
      expect(h.title, path).toBe(title);
      await expect(h.page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
      await h.page.context().close();
    }
  });

  test('the Google Search Console tag is in the built HTML, exactly as given', async ({ request }) => {
    const tag = '<meta name="google-site-verification" content="jPs0bf0g0jauIlJrSDAhfnNRqDcvmAwR7S_cDWL1tdg" />';
    for (const path of ['/', '/fr', '/en']) {
      const html = await (await request.get(`.${path}`)).text();
      expect(html.split(tag).length - 1, path).toBe(1);
      expect(html.indexOf(tag), path).toBeLessThan(html.indexOf('</head>'));
    }
  });

  test('hreflang links only real translations, both ways', async ({ browser }) => {
    const sets: Record<string, string[]> = {};
    for (const path of PAGES) {
      const h = await read(browser, path);
      sets[path] = h.alternates.map((a) => `${a.hreflang} ${a.href}`).sort();
      // Social previews name the other language only where a translation exists.
      const other = path.startsWith('/fr') ? 'en_US' : 'fr_FR';
      expect(h.ogLocaleAlternates, path).toEqual(h.alternates.length ? [other] : []);
      await h.page.context().close();
    }
    const home = [`en ${SITE}/en`, `fr ${SITE}/fr`, `x-default ${SITE}/`];
    for (const p of ['/', '/fr', '/en']) expect(sets[p], p).toEqual(home);
    const ats = [`en ${SITE}/en/ats-friendly-resume`, `fr ${SITE}/fr/cv-ats`];
    expect(sets['/fr/cv-ats']).toEqual(ats);
    expect(sets['/en/ats-friendly-resume']).toEqual(ats);
    const check = [`en ${SITE}/en/ats-cv-check`, `fr ${SITE}/fr/tester-cv-ats`];
    expect(sets['/fr/tester-cv-ats']).toEqual(check);
    expect(sets['/en/ats-cv-check']).toEqual(check);
    // No translation: no hreflang at all.
    for (const p of ['/fr/cv-alternance', '/fr/cv-etudiant-sans-experience', '/fr/editor', '/en/editor']) expect(sets[p], p).toEqual([]);
  });

  test('the home pages describe a free web app, with no ratings or reviews', async ({ browser }) => {
    for (const path of ['/fr', '/en']) {
      const h = await read(browser, path);
      expect(h.jsonLd).toHaveLength(1);
      expect(h.jsonLd[0]).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        url: SITE + path,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0' },
        sameAs: 'https://github.com/Mosugar/cv-builder',
      });
      // Only properties schema.org defines for apps: codeRepository belongs to source code.
      expect(h.jsonLd[0]).not.toHaveProperty('codeRepository');
      // No property such as aggregateRating, review or reviewCount, at any depth.
      const keys = JSON.stringify(h.jsonLd).match(/"[A-Za-z@]+":/g) ?? [];
      expect(keys.filter((k) => /^"(aggregateRating|rating\w*|review\w*)":$/i.test(k))).toEqual([]);
      await h.page.context().close();
    }
  });

  test('the home pages and guides are readable without JavaScript', async ({ browser }) => {
    const fr = await read(browser, '/fr');
    await expect(fr.page.locator('h1')).toBeVisible();
    await expect(fr.page.locator('h1')).toHaveText('Un CV clair, lisible par les recruteurs comme par les logiciels.');
    await expect(fr.page.getByText('Trois promesses, rien de plus')).toBeVisible();
    expect(fr.links).toContain('/fr/editor');
    // The home pages list the guides in their language.
    expect(fr.links).toEqual(expect.arrayContaining(['/fr/cv-alternance', '/fr/cv-etudiant-sans-experience', '/fr/cv-ats']));
    expect(fr.links).not.toContain('/en/ats-friendly-resume');
    await fr.page.context().close();

    for (const path of GUIDES) {
      const g = await read(browser, path);
      // Static pages ship no script at all.
      expect(g.moduleScripts, path).toBe(0);
      await expect(g.page.locator('h1')).toBeVisible();
      await expect(g.page.getByTestId('draft-banner')).toHaveCount(0);
      await expect(g.page.locator('article')).toBeVisible();
      expect(g.links.filter((l) => l.includes('?example=')).length, path).toBe(2);
      await g.page.context().close();
    }
  });

  test('the CV check pages read as real pages without JavaScript, and say they are not a real ATS', async ({ browser }) => {
    for (const [path, h1, notAts] of [
      ['/fr/tester-cv-ats', 'Voyez ce que les logiciels lisent dans votre CV', 'Ce n’est pas un vrai logiciel de recrutement (ATS), et il ne garantit rien.'],
      ['/en/ats-cv-check', 'See what software reads in your CV', 'It is not a real applicant tracking system (ATS), and it guarantees nothing.'],
    ] as const) {
      const h = await read(browser, path);
      await expect(h.page.locator('h1')).toHaveText(h1);
      await expect(h.page.getByText(notAts)).toBeVisible();
      await expect(h.page.getByTestId('drop-zone')).toBeVisible();
      await h.page.context().close();
    }
    // Each home page links to the check page in its language.
    for (const lang of ['fr', 'en'] as const) {
      const home = await read(browser, `/${lang}`);
      expect(home.links).toContain(lang === 'fr' ? '/fr/tester-cv-ats' : '/en/ats-cv-check');
      expect(home.links).toContain(`/${lang}/editor?import`);
      await home.page.context().close();
    }
  });

  test('pages link to each other, and every internal link works', async ({ browser, request }) => {
    const seen = new Set<string>();
    for (const path of PAGES) {
      const h = await read(browser, path);
      for (const href of h.links) if (href.startsWith('/')) seen.add(href.split(/[?#]/)[0]!);
      await h.page.context().close();
    }
    expect([...seen]).toEqual(expect.arrayContaining(['/fr', '/en', '/fr/editor', '/en/editor', '/fr/cv-ats', '/en/ats-friendly-resume']));
    for (const href of seen) expect((await request.get(`.${href}`)).status(), href).toBe(200);
  });

  test('sitemap.xml lists the indexable pages, robots.txt points to it, and old links still redirect', async ({ request, page }) => {
    const sitemap = await (await request.get('./sitemap.xml')).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(PAGES.filter((p) => !NOINDEX.includes(p)).map((p) => SITE + p));
    const robots = await (await request.get('./robots.txt')).text();
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).not.toMatch(/Disallow: \/\s/);

    await page.goto('./#/editor/review');
    await expect(page).toHaveURL(/\/en\/editor#review$/);
  });

  test('a real 404 page, in both languages, kept out of search engines', async ({ request }) => {
    expect((await request.get('./no-such-page')).status()).toBe(404);
    // Vercel serves dist/404.html for any missing address.
    const html = readFileSync('dist/404.html', 'utf8');
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain('Page introuvable');
    expect(html).toContain('Page not found');
    expect(html).not.toContain('type="module"');
  });
});

test('a guide opens its example as a new CV and keeps the existing ones', async ({ page }) => {
  await page.goto('./en/editor');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipWelcome(page);
  await page.locator('input[name=fullName]').fill('My Own CV');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  await page.goto('./fr/cv-ats');
  await page.getByRole('link', { name: 'Ouvrir cet exemple dans l’éditeur' }).first().click();
  await expect(page).toHaveURL(/\/fr\/editor$/);
  await expect(page.locator('input[name=fullName]')).toHaveValue('Sophie Laurent (fictive)');
  // Tracked as example content, like "Try with an example".
  await expect(page.getByText(/contenu d’exemple/).first()).toBeVisible();
  await page.reload();
  await expect(page.locator('input[name=fullName]')).toHaveValue('Sophie Laurent (fictive)');
  await page.getByTestId('library-button').click();
  await expect(page.getByTestId('library-list').locator('li[data-cv]')).toHaveCount(2);
  await expect(page.getByTestId('library-list')).toContainText('My Own CV');
});

test.describe('the former vercel.app address', () => {
  // Serve the local build under the old host name, and stand in for the new site.
  async function asOldHost(page: Page) {
    await page.route(`${OLD}/**`, async (route) => {
      const url = new URL(route.request().url());
      const local = await page.request.get(`http://localhost:4173${url.pathname}${url.search}`);
      await route.fulfill({ response: local });
    });
    await page.route(`${SITE}/**`, (route) => route.fulfill({ body: '<title>New site</title>', contentType: 'text/html' }));
  }

  test('visitors with nothing saved go to the new address, same page', async ({ page }) => {
    await asOldHost(page);
    await page.goto(`${OLD}/fr/cv-ats`);
    await expect(page).toHaveURL(`${SITE}/fr/cv-ats`);
  });

  test('visitors with a saved CV stay, and are shown how to export it first', async ({ page }) => {
    await asOldHost(page);
    await page.goto(`${OLD}/en/editor`);
    await expect(page).toHaveURL(`${SITE}/en/editor`);
    await page.goto(`${OLD}/favicon.svg`);
    await page.evaluate(() => {
      localStorage.setItem('cv-builder:index', JSON.stringify({ active: 'a', cvs: [{ id: 'a', name: '', updatedAt: 1, welcomed: true }] }));
      localStorage.setItem('cv-builder:cv:a', JSON.stringify({ app: 'cv-builder', schemaVersion: 2, cv: { contact: { fullName: 'Old Address Person' } } }));
    });
    await page.goto(`${OLD}/en`);
    const notice = page.getByTestId('moved-notice');
    await expect(notice).toContainText('CV Builder has moved to cv-ats-gratuit.vercel.app');
    const download = page.waitForEvent('download');
    await notice.getByRole('button', { name: 'Export Old Address Person' }).click();
    const file = await (await download).path();
    expect(JSON.parse(readFileSync(file, 'utf8')).cv.contact.fullName).toBe('Old Address Person');
    await expect(notice.getByRole('link', { name: 'Go to the new address' })).toHaveAttribute('href', `${SITE}/en`);
  });
});
