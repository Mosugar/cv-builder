import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { downloadPdf, fillCV, openEmptyEditor, tabKey, type FakeCV } from './helpers';

const FIX = 'tests/fixtures/import';
// Browser storage saved by the live site (version 1.0): these CVs must come out untouched.
const LIVE: Record<string, string> = JSON.parse(readFileSync('tests/fixtures/live-storage.json', 'utf8'));

/** Collects every request that leaves this site. The import must make none. */
function outsideRequests(page: Page): string[] {
  const outside: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['data:', 'blob:'].includes(url.protocol) && url.host !== 'localhost:4173') outside.push(r.url());
  });
  return outside;
}

async function seedLive(page: Page) {
  await page.goto('./en');
  await page.evaluate((data) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, LIVE);
}

const storage = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!])));

const activeCV = (page: Page) =>
  page.evaluate(() => {
    const index = JSON.parse(localStorage.getItem('cv-builder:index')!);
    return JSON.parse(localStorage.getItem(`cv-builder:cv:${index.active}`)!).cv;
  });

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Import my old CV' });

test('a LinkedIn profile, imported from the home page, opens as a new CV and saved CVs stay exactly as they were', async ({ page }) => {
  await seedLive(page);
  const outside = outsideRequests(page);
  await page.goto('./en');
  await page.getByTestId('import-start').click();
  await expect(dialog(page)).toBeVisible();
  // The welcome questions wait while the import is open.
  await expect(page.getByRole('dialog', { name: 'Let’s start your CV' })).toHaveCount(0);

  await dialog(page).getByTestId('import-file').setInputFiles(`${FIX}/linkedin-en.pdf`);
  await expect(page.getByRole('heading', { name: 'What software reads' })).toBeFocused();
  await expect(page.getByTestId('word-count')).toHaveText(/^\d+ words found/);
  await expect(page.getByTestId('problems').locator('[data-problem]')).toHaveText([/Two columns mixed together/]);
  await expect(page.getByTestId('raw-text')).toContainText('Jordan Fictional');
  await expect(dialog(page)).toContainText('This is not a real applicant tracking system, and it guarantees nothing');

  await page.getByTestId('import-continue').click();
  await expect(page.getByRole('heading', { name: 'Check the sorting' })).toBeFocused();
  await expect(page.getByTestId('unplaced')).toContainText('Unplaced text (0)');
  await expect(page.getByTestId('unplaced')).toContainText('Page number (1)');
  // The third role's employer is a guess, marked for checking.
  const employers = dialog(page).getByLabel('Employer', { exact: true });
  for (const [i, name] of ['Fictional Apps', 'Example Studio', 'Example Studio'].entries()) await expect(employers.nth(i)).toHaveValue(name);
  await expect(employers.nth(0)).not.toHaveAccessibleDescription('This is a guess: check it.');
  await expect(employers.nth(2)).toHaveAccessibleDescription('This is a guess: check it.');

  await page.getByTestId('create-cv').click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByLabel('Full name')).toHaveValue('Jordan Fictional');
  await expect(page.getByText('Your CV was imported as a new CV.')).toBeVisible();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  const after = await storage(page);
  for (const [key, raw] of Object.entries(LIVE).filter(([k]) => k.startsWith('cv-builder:cv:'))) expect(after[key], key).toBe(raw);
  const index = JSON.parse(after['cv-builder:index']!);
  expect(index.cvs).toHaveLength(3);
  const cv = await activeCV(page);
  expect(cv.experience.map((e: { title: string }) => e.title)).toEqual(['Product Manager', 'Senior Product Owner', 'Product Owner']);
  expect(outside).toEqual([]);
});

const own: FakeCV = {
  contact: {
    fullName: 'Inès Fictive-Dubois',
    headline: 'Chargée de communication',
    email: 'ines.fictive@example.com',
    phone: '+33 6 98 76 54 32',
    location: 'Rennes, France',
    linkedin: 'linkedin.com/in/ines-fictive',
  },
  summary: 'Chargée de communication depuis six ans, j’écris pour le web et pour la presse locale, et je coordonne les événements d’une association de quartier.',
  jobs: [
    {
      title: 'Chargée de communication',
      employer: 'Mairie Fictive',
      city: 'Rennes',
      start: ['04', '2021'],
      current: true,
      description: 'Refonte du site de la ville, deux fois plus de visites en un an\nRédaction du magazine municipal',
    },
    { title: 'Assistante de communication', employer: 'Agence Exemple', city: 'Nantes', start: ['09', '2018'], end: ['03', '2021'], description: 'Suivi de dix clients' },
  ],
  degrees: [{ degree: 'Master Communication', school: 'Université Fictive', city: 'Rennes', start: ['09', '2016'], end: ['06', '2018'] }],
  courses: [{ name: 'Accessibilité numérique', institution: 'Organisme Test', date: ['05', '2022'] }],
  skills: ['Rédaction web', 'Réseaux sociaux', 'InDesign'],
  languages: [
    { name: 'Français', level: 'Native' },
    { name: 'Anglais', level: 'Fluent' },
  ],
};

test('a PDF downloaded from the app comes back complete through "My CVs"', async ({ page }) => {
  test.slow();
  await openEmptyEditor(page);
  await fillCV(page, own);
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  const original = await activeCV(page);
  const file = await downloadPdf(page);
  const outside = outsideRequests(page);

  await page.getByTestId('library-button').click();
  await page.getByRole('dialog', { name: 'My CVs' }).getByRole('button', { name: 'Import a CV' }).click();
  await dialog(page).getByTestId('import-file').setInputFiles(file);
  await expect(page.getByTestId('problems')).toHaveText('No problem found: the text is there, in one reading order, with readable letters.');
  await page.getByTestId('import-continue').click();
  await expect(page.getByTestId('unplaced')).toContainText('Unplaced text (0)');
  await page.getByTestId('create-cv').click();
  // The editor stays on the step it was on (Summary), now with the imported CV.
  await expect(page.getByTestId('library-button')).toContainText(own.contact.fullName);
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  const copy = await activeCV(page);
  const noIds = (list: Array<Record<string, unknown>>) => list.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'id')));
  expect(copy.contact).toEqual(original.contact);
  expect(copy.links.map((l: { kind: string; url: string }) => [l.kind, l.url])).toEqual([['linkedin', 'linkedin.com/in/ines-fictive']]);
  expect(copy.summary).toBe(original.summary);
  expect(noIds(copy.experience)).toEqual(noIds(original.experience));
  expect(noIds(copy.education)).toEqual(noIds(original.education));
  expect(noIds(copy.courses)).toEqual(noIds(original.courses));
  expect(noIds(copy.skills)).toEqual(noIds(original.skills));
  expect(noIds(copy.languages)).toEqual(noIds(original.languages));
  expect(copy.settings.cvLanguage).toBe('fr');
  // The first CV is still there, unchanged.
  const index = JSON.parse((await storage(page))['cv-builder:index']!);
  expect(index.cvs).toHaveLength(2);
  expect(outside).toEqual([]);
});

test('files that cannot be read get a clear reason, and another file can be tried', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByTestId('library-button').click();
  await page.getByRole('dialog', { name: 'My CVs' }).getByRole('button', { name: 'Import a CV' }).click();
  const cases: Array<[Parameters<Page['setInputFiles']>[1], string, RegExp]> = [
    [`${FIX}/damaged.pdf`, 'damaged', /seems damaged/],
    [`${FIX}/password.pdf`, 'password', /protected by a password/],
    [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('just some notes') }, 'wrongType', /not a PDF or a Word/],
    [{ name: 'old.doc', mimeType: 'application/msword', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) }, 'oldWord', /old Word file \(\.doc\)/],
    [{ name: 'huge.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(11 * 1024 * 1024, 32) }, 'tooBig', /over 10 MB/],
  ];
  for (const [file, code, message] of cases) {
    await dialog(page).getByTestId('import-file').setInputFiles(file);
    const error = page.getByTestId('import-error');
    await expect(error).toHaveAttribute('data-code', code);
    await expect(error).toContainText(message);
    await expect(page.getByRole('heading', { name: 'This file could not be read' })).toBeFocused();
    await error.getByRole('button', { name: 'Try another file' }).click();
    await expect(page.getByTestId('drop-zone')).toBeVisible();
  }
});

test('a scanned CV: 0 words, explained, and starting from scratch opens the welcome questions', async ({ page }) => {
  await page.goto('./en/editor');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('dialog', { name: 'Let’s start your CV' }).getByRole('button', { name: 'Import my old CV' }).click();
  await dialog(page).getByTestId('import-file').setInputFiles(`${FIX}/scan.pdf`);
  await expect(page.getByTestId('word-count')).toHaveText('0 words found');
  await expect(page.getByTestId('no-text')).toContainText('This PDF is probably an image');
  await expect(page.getByTestId('problems')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start from scratch' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Contact', level: 2 })).toBeVisible();
});

test('on a phone, by keyboard only: the French check page, a Word file, a moved text, then the editor', async ({ page, browserName }) => {
  const tab = tabKey(browserName);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./fr/tester-cv-ats');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const outside = outsideRequests(page);
  const noSideScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await noSideScroll();

  // Tab to "Choose a file" and open the picker with Enter.
  const choose = page.getByRole('button', { name: 'Choisir un fichier' });
  for (let i = 0; i < 12 && !(await choose.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(tab);
  await expect(choose).toBeFocused();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await chooser).setFiles(`${FIX}/linkedin-fr.pdf`);
  await expect(page.getByRole('heading', { name: 'Ce que lisent les logiciels' })).toBeFocused();
  await noSideScroll();

  const next = page.getByTestId('import-continue');
  for (let i = 0; i < 6 && !(await next.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(tab);
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Vérifiez le tri' })).toBeFocused();
  await noSideScroll();

  // Move the page number into the summary, by keyboard.
  const pages = page.getByText('Numéro de page (1)');
  await pages.focus();
  await page.keyboard.press('Enter');
  const select = page.getByLabel('Déplacer « Page 1 sur 1 » vers');
  await select.focus();
  await select.selectOption({ label: 'Profil' });
  await page.keyboard.press(tab);
  await expect(page.getByRole('button', { name: 'Déplacer', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Profil')).toHaveValue(/Page 1 sur 1$/);
  await noSideScroll();

  await page.getByTestId('create-cv').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fr\/editor$/);
  await expect(page.getByLabel('Nom complet')).toHaveValue('Jordan Fictional');
  expect(outside).toEqual([]);
});

test('a Word file on the English check page opens in the editor, without a blank CV left behind', async ({ page }) => {
  await page.goto('./en/ats-cv-check');
  await page.evaluate(() => localStorage.clear());
  await page.getByTestId('import-file').setInputFiles(`${FIX}/cv-en.docx`);
  await expect(page.getByTestId('word-count')).toHaveText(/^\d+ words found$/);
  await expect(page.getByTestId('raw-text')).toContainText('Backend Developer at Example Payments');
  await page.getByTestId('import-continue').click();
  await page.getByTestId('create-cv').click();
  await expect(page).toHaveURL(/\/en\/editor$/);
  await expect(page.getByLabel('Full name')).toHaveValue('Sam Fictional');
  await expect(page.getByRole('dialog', { name: 'Let’s start your CV' })).toHaveCount(0);
  // A blank first CV is not left behind: only the imported one is in the list.
  await page.getByTestId('library-button').click();
  await expect(page.getByRole('dialog', { name: 'My CVs' }).getByRole('listitem')).toHaveCount(1);
});
