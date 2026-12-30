import { expect, test, type Page } from '@playwright/test';
import {
  addLink,
  downloadPdf,
  flat,
  goToStep,
  openEmptyEditor,
  pdfFonts,
  pdfImageCount,
  pdfInfo,
  pdfLinks,
  pdfText,
  pdfTextColor,
  skipWelcome,
  tabKey,
} from './helpers';

/** The saved data of the CV that is open, straight from localStorage. */
async function savedCV(page: Page) {
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  return page.evaluate(() => {
    const index = JSON.parse(localStorage.getItem('cv-builder:index')!);
    return JSON.parse(localStorage.getItem(`cv-builder:cv:${index.active}`)!).cv;
  });
}

/** Everything but the design, to check that design actions never touch the content. */
function withoutDesign(cv: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(cv).filter(([key]) => key !== 'design'));
}

async function addEntry(page: Page, button: string) {
  await page.getByRole('button', { name: button, exact: true }).click();
  const entry = page.locator('li[data-entry]:focus-within');
  await expect(entry).toHaveCount(1);
  return entry;
}

test.describe('searchable lists', () => {
  test('places: type 2 letters, use the keyboard, accents ignored, free text kept', async ({ page }) => {
    await openEmptyEditor(page);
    const field = page.getByRole('combobox', { name: 'City and country' });
    await field.fill('f');
    await expect(page.getByRole('listbox')).toBeHidden();
    await field.fill('fes');
    const list = page.getByRole('listbox', { name: 'Suggestions' });
    await expect(list.getByRole('option').first()).toHaveText(/Fes, Morocco/);
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(field).toHaveAttribute('aria-activedescendant', /opt-0$/);
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('Fes, Morocco');
    await expect(list).toBeHidden();

    // Accents and case are ignored; French names are found too.
    await field.fill('SAINT-ETIE');
    await expect(list.getByRole('option').first()).toHaveText(/Saint-Étienne, France/);
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(field).toHaveValue('SAINT-ETIE');

    // Free text is always allowed.
    await field.fill('Atlantis Bay, Nowhere');
    await page.keyboard.press('Tab');
    await expect(field).toHaveValue('Atlantis Bay, Nowhere');

    // Opening the list before typing suggests France and Morocco first.
    await field.fill('');
    await field.focus();
    await page.keyboard.press('ArrowDown');
    await expect(list.getByRole('option').nth(0)).toHaveText('France');
    await expect(list.getByRole('option').nth(1)).toHaveText('Morocco');
    await expect(page.getByText('Place names: GeoNames (CC BY 4.0)')).toBeVisible();
  });

  test('languages: searchable in French and English, written in the CV language, level empty', async ({ page }) => {
    await openEmptyEditor(page);
    await page.getByRole('radiogroup', { name: 'CV language' }).getByText('Français').click();
    await goToStep(page, 'Skills');
    const entry = await addEntry(page, 'Add a language');
    await expect(entry.getByLabel('Level')).toHaveValue('');
    const field = entry.getByRole('combobox', { name: 'Language' });
    // English query, French CV: the French name goes into the CV.
    await field.fill('spani');
    await page.getByRole('option', { name: /Espagnol/ }).click();
    await expect(field).toHaveValue('Espagnol');
    await field.fill('arabe maro');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('Arabe marocain');
    await expect(entry.getByLabel('Level')).toHaveValue('');
  });
});

test('links: LinkedIn, GitHub, portfolio and custom, reordered and deleted; short text, full targets', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Links Person');
  await page.getByLabel('Email').fill('links@example.com');
  await page.getByLabel('Phone').fill('+33 6 11 22 33 44');
  await addLink(page, 'LinkedIn', 'https://www.linkedin.com/in/links-person/');
  await addLink(page, 'GitHub', 'github.com/links-person');
  await addLink(page, 'Other link', 'dribbble.com/links', 'Dribbble');
  await addLink(page, 'Portfolio', 'javascript:alert(1)');
  await expect(page.getByText('This address looks incomplete.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete: Portfolio' }).click();
  await page.getByRole('button', { name: 'Move up: Dribbble' }).click();

  const file = await downloadPdf(page);
  const text = flat(pdfText(file));
  // In order; a line may break between two items, never inside one.
  expect(text).toMatch(/links@example\.com \| \+33 6 11 22 33 44 \| linkedin\.com\/in\/links-person \| Dribbble: dribbble\.com\/links (\| )?github\.com\/links-person/);
  expect(text).not.toContain('https://');
  expect(text).not.toContain('javascript');
  expect(await pdfLinks(file)).toEqual([
    'mailto:links@example.com',
    'tel:+33611223344',
    'https://www.linkedin.com/in/links-person/',
    'https://dribbble.com/links',
    'https://github.com/links-person',
  ]);
});

test('projects, custom sections, order and hidden sections in the PDF', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Section Person');
  await goToStep(page, 'Experience');
  const p = await addEntry(page, 'Add a project');
  await p.getByLabel('Project name').fill('Open data map');
  await p.getByLabel('Your role').fill('Lead developer');
  await p.getByLabel('Link').fill('github.com/section/map');
  await p.getByLabel('Technologies').fill('TypeScript, Leaflet');
  await p.getByLabel('Description').fill('Mapped 2,000 bike stations');
  await goToStep(page, 'Summary');
  await page.getByLabel('Professional summary').fill('Builds useful maps.');

  await goToStep(page, 'Sections');
  await page.getByRole('button', { name: 'Volunteering' }).click();
  const panel = page.locator('[id^="section-panel-"]');
  await expect(panel.getByLabel('Section title')).toBeFocused();
  await panel.getByRole('button', { name: 'Add an entry' }).click();
  await panel.getByLabel('Title', { exact: true }).fill('Food bank helper');
  await panel.getByLabel('Organisation or place').fill('Fictional Food Bank');
  // Move Volunteering above Projects, by keyboard, and hide the summary.
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Move “Volunteering” up' }).press('Enter');
  await page.getByRole('checkbox', { name: 'Show “Summary” on the CV' }).uncheck();
  const order = await page.locator('[data-testid="section-order"] > li').evaluateAll((els) => els.map((e) => e.getAttribute('data-section')));
  expect(order.slice(0, 3)).toEqual(['summary', expect.stringMatching(/^custom:/), 'experience']);

  let text = flat(pdfText(await downloadPdf(page)));
  expect(text).not.toContain('Builds useful maps.');
  expect(text).toMatch(/Volunteering Food bank helper Fictional Food Bank .*Projects Open data map Lead developer · github.com\/section\/map Technologies: TypeScript, Leaflet • Mapped 2,000 bike stations/);

  // Showing it again brings the content back.
  await page.getByRole('checkbox', { name: 'Show “Summary” on the CV' }).check();
  text = flat(pdfText(await downloadPdf(page)));
  expect(text).toContain('Summary Builds useful maps.');
  expect((await savedCV(page)).summary).toBe('Builds useful maps.');
});

test.describe('design', () => {
  test('the colour controls are reached from the preview with the keyboard only', async ({ page, browserName }) => {
    const tab = tabKey(browserName);
    await openEmptyEditor(page);
    const preview = page.getByRole('complementary', { name: 'Preview' });
    const toDesign = preview.getByRole('button', { name: 'All colours are in the Design step' });
    const heading = page.getByRole('heading', { name: 'Design', level: 2 });

    await page.getByTestId('paper').focus();
    await page.keyboard.press(tab);
    await expect(toDesign).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();

    // On to the first colour, the one of the name.
    const black = page.getByTestId('colors-name').getByRole('radio', { name: 'Black' });
    for (let i = 0; i < 10 && !(await black.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(tab);
    await expect(black).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('colors-name').getByRole('radio', { name: 'Navy blue' })).toBeChecked();
    expect((await savedCV(page)).design.colors.name).toBe('#1f3a5f');

    // With the Design step open already, the focus moves to it again.
    await toDesign.focus();
    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();

    await page.getByRole('button', { name: 'FR' }).first().click();
    await expect(page.getByRole('button', { name: 'Toutes les couleurs sont à l’étape Mise en page' })).toBeVisible();
  });

  test('on a phone, the link of the colour choice goes back to the Design step when it is open already', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openEmptyEditor(page);
    await page.getByLabel('Full name').fill('Colour Person');
    await page.goto('./en/editor#design');
    const heading = page.getByRole('heading', { name: 'Design', level: 2 });
    await expect(heading).toBeVisible();
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(heading).toBeHidden();
    await page.locator('[data-pick="name"]').click({ timeout: 15000 });
    await page.getByTestId('color-popover').getByRole('button', { name: 'Design →' }).click();
    await expect(heading).toBeFocused();
  });

  test('clicking the name or a title in the preview opens its colour; the same controls work in the Design step', async ({ page }) => {
    await openEmptyEditor(page);
    await page.getByLabel('Full name').fill('Colour Person');
    await goToStep(page, 'Summary');
    await page.getByLabel('Professional summary').fill('A short summary.');
    const name = page.locator('[data-pick="name"]');
    await expect(name).toHaveCount(1, { timeout: 15000 });
    await name.click();
    const popover = page.getByTestId('color-popover');
    await expect(popover).toBeVisible();
    await popover.getByTitle('Navy blue').click();
    await expect(popover.getByRole('radio', { name: 'Navy blue' })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();

    await page.locator('[data-pick="headings"]').first().click();
    await popover.getByTitle('Steel blue').click();
    await page.keyboard.press('Escape');
    let file = await downloadPdf(page);
    expect(await pdfTextColor(file, 'Colour Person')).toBe('#1f3a5f');
    expect(await pdfTextColor(file, 'Summary')).toBe('#2b5c8a');
    // Body text stays dark.
    expect(await pdfTextColor(file, 'A short summary.')).toBe('#111111');

    // Design step: a low-contrast custom colour shows a warning, never blocks.
    await goToStep(page, 'Design');
    const lines = page.getByTestId('colors-lines');
    await lines.getByLabel('Hex code').fill('#cccccc');
    await lines.getByLabel('Hex code').press('Enter');
    await expect(lines.getByRole('alert')).toContainText('below 4.5:1');
    await page.getByTestId('colors-name').getByRole('button', { name: 'Apply to all titles' }).click();
    expect((await savedCV(page)).design.colors).toEqual({ name: '#1f3a5f', headings: '#1f3a5f', lines: '#1f3a5f' });
    await page.getByTestId('colors-name').getByRole('button', { name: 'Back to black' }).click();
    expect((await savedCV(page)).design.colors).toEqual({ name: '#111111', headings: '#111111', lines: '#111111' });

    // Fonts and sizes, by keyboard.
    await page.getByRole('radio', { name: 'Source Serif 4' }).check();
    const size = page.getByRole('slider', { name: /Text size/ });
    await size.focus();
    await page.keyboard.press('ArrowRight');
    await expect(size).toHaveAttribute('aria-valuetext', '10.5 pt');
    file = await downloadPdf(page);
    expect(pdfFonts(file)).toMatch(/SourceSerif4/);
    expect((await savedCV(page)).design).toMatchObject({ font: 'source-serif', bodySize: 10.5 });
  });

  test('"Fit to one page" and "Reset design" never change the content', async ({ page }) => {
    await openEmptyEditor(page);
    await page.getByTestId('try-example').click();
    await goToStep(page, 'Experience');
    // Add jobs until the CV just runs onto a second page.
    const pages = page.getByTestId('page-total');
    for (let i = 0; i < 6; i++) {
      const e = await addEntry(page, 'Add a job');
      await e.getByLabel('Job title').fill(`Extra role ${i}`);
      await e.getByLabel('Description').fill(`First achievement of role ${i}\nSecond achievement of role ${i}`);
      await expect(pages).toHaveText(/page/, { timeout: 15000 });
      await page.waitForTimeout(900);
      if ((await pages.textContent()) === '2 pages') break;
    }
    await expect(pages).toHaveText('2 pages');
    await goToStep(page, 'Design');
    const before = await savedCV(page);
    const pagesBefore = pdfInfo(await downloadPdf(page, { exampleWarning: true })).pages;
    expect(pagesBefore).toBe(2);
    await page.getByTestId('fit-one-page').click();
    await expect(page.getByText('Your CV now fits on one page.')).toBeVisible({ timeout: 30000 });
    const fitted = await savedCV(page);
    const fittedFile = await downloadPdf(page, { exampleWarning: true });
    expect(pdfInfo(fittedFile).pages).toBe(1);
    const contentBefore = withoutDesign(before);
    expect(withoutDesign(fitted)).toEqual(contentBefore);

    await page.getByRole('button', { name: 'Reset design' }).click();
    const reset = await savedCV(page);
    expect(reset.design).toMatchObject({ font: 'plex-sans', bodySize: 10, margin: 48, spacing: 1 });
    expect(withoutDesign(reset)).toEqual(contentBefore);
  });
});

/** A JPEG with an EXIF block holding a fake GPS location, to check it is stripped. */
async function jpegWithExif(page: Page): Promise<Buffer> {
  await page.setContent('<div style="width:300px;height:200px;background:linear-gradient(90deg,#c33,#36c)"></div>');
  const jpeg = await page.locator('div').screenshot({ type: 'jpeg' });
  await page.goBack().catch(() => {});
  const payload = Buffer.concat([Buffer.from('Exif\0\0MM\0*\0\0\0\x08'), Buffer.from('GPS-SECRET-48.8566N-2.3522E')]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(payload.length + 2);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), length, payload, jpeg.subarray(2)]);
}

test('photo: off by default, cropped, compressed, metadata removed, top right of the PDF', async ({ page }) => {
  const image = await jpegWithExif(page);
  expect(image.includes('GPS-SECRET')).toBe(true);
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Photo Person');
  expect((await savedCV(page)).photo).toBeNull();
  expect(pdfImageCount(await downloadPdf(page))).toBe(0);

  await page.getByTestId('photo-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: image });
  const dialog = page.getByRole('dialog', { name: 'Crop your photo' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('slider', { name: 'Zoom' }).fill('1.5');
  await dialog.getByTestId('crop-area').focus();
  await page.keyboard.press('ArrowLeft');
  await dialog.getByRole('radio', { name: 'Square' }).check();
  await dialog.getByRole('button', { name: 'Use this photo' }).click();
  await expect(page.getByTestId('photo-thumb')).toBeVisible();

  const saved = (await savedCV(page)).photo;
  expect(saved.shape).toBe('square');
  const bytes = Buffer.from(saved.data.split(',')[1], 'base64');
  expect(bytes.length).toBeLessThan(90_000);
  expect(bytes.includes('GPS-SECRET')).toBe(false);
  expect(bytes.includes('Exif')).toBe(false);

  const file = await downloadPdf(page);
  expect(pdfImageCount(file)).toBe(1);
  expect(flat(pdfText(file))).toContain('Photo Person');

  await page.getByRole('button', { name: 'Remove photo' }).click();
  expect((await savedCV(page)).photo).toBeNull();
});

test('several CVs: create with the welcome questions, rename, duplicate, delete with undo, survive a reload', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('First Person');
  await expect(page.getByTestId('library-button')).toContainText('First Person');

  await page.getByTestId('library-button').click();
  const library = page.getByRole('dialog', { name: 'My CVs' });
  await library.getByRole('button', { name: 'New CV' }).click();
  const welcome = page.getByRole('dialog', { name: 'Let’s start your CV' });
  await welcome.getByLabel('Full name').fill('Second Person');
  await welcome.getByLabel('Email').fill('second@example.com');
  await welcome.getByLabel('Job title or headline').fill('Nurse');
  await welcome.getByText('Français').click();
  await welcome.getByRole('button', { name: 'Start my CV' }).click();
  await expect(page.locator('input[name=fullName]')).toHaveValue('Second Person');
  await expect(page.getByLabel('Email')).toHaveValue('second@example.com');
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();

  await page.getByTestId('library-button').click();
  await expect(library.locator('li[data-cv]')).toHaveCount(2);
  await library.getByRole('button', { name: 'Rename: Second Person' }).click();
  await library.getByLabel('CV name').fill('Nursing jobs');
  await library.getByRole('button', { name: 'Save', exact: true }).click();
  await library.getByRole('button', { name: 'Duplicate: First Person' }).click();
  await expect(library.locator('li[data-cv]')).toHaveCount(3);
  await expect(library.getByText('First Person (copy)')).toBeVisible();
  await library.getByRole('button', { name: 'Delete: First Person (copy)' }).click();
  await expect(library.locator('li[data-cv]')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByTestId('library-button').click();
  await expect(library.locator('li[data-cv]')).toHaveCount(3);
  await library.getByRole('button', { name: /^First Person/ }).first().click();
  await expect(page.locator('input[name=fullName]')).toHaveValue('First Person');

  await page.reload();
  await expect(page.locator('input[name=fullName]')).toHaveValue('First Person');
  await expect(page.getByRole('dialog', { name: 'Let’s start your CV' })).toHaveCount(0);
  await page.getByTestId('library-button').click();
  await expect(library.getByText('Nursing jobs')).toBeVisible();

  // Returning visitors see "Continue my CV".
  await page.goto('./en');
  await expect(page.getByTestId('start')).toHaveText(/Continue my CV/);
});

test('a CV saved by the previous version opens with nothing lost', async ({ page }) => {
  await page.goto('./en');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      'cv-builder:data',
      JSON.stringify({
        app: 'cv-builder',
        schemaVersion: 1,
        cv: {
          contact: { fullName: 'Old Version', email: 'old@example.com', phone: '', location: 'Nantes, France', linkedin: 'linkedin.com/in/old', website: 'old.dev' },
          summary: 'Saved before the update.',
          experience: [{ id: 'e1', title: 'Baker', employer: 'Fictional Bakery', city: 'Nantes', start: { month: '01', year: '2020' }, end: { month: '', year: '' }, current: true, description: 'Bread' }],
          education: [],
          skills: [{ id: 's1', name: 'Pastry' }],
          languages: [],
          courses: [],
          settings: { cvLanguage: 'en', paper: 'A4' },
        },
      }),
    );
  });
  await page.goto('./en/editor');
  await expect(page.locator('input[name=fullName]')).toHaveValue('Old Version');
  await expect(page.getByRole('dialog', { name: 'Let’s start your CV' })).toHaveCount(0);
  await expect(page.getByLabel('Address')).toHaveCount(2);
  const file = await downloadPdf(page);
  const text = flat(pdfText(file));
  for (const part of ['Old Version', 'old@example.com', 'linkedin.com/in/old', 'old.dev', 'Saved before the update.', 'Baker', 'Fictional Bakery, Nantes', 'Pastry']) {
    expect(text).toContain(part);
  }
  expect(await page.evaluate(() => localStorage.getItem('cv-builder:data'))).toBeNull();
});

test('when storage is full the app says so, keeps working and still exports', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if ((window as unknown as { __full?: boolean }).__full && key.startsWith('cv-builder:cv:')) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await openEmptyEditor(page);
  await page.evaluate(() => ((window as unknown as { __full?: boolean }).__full = true));
  await page.getByLabel('Full name').fill('Full Storage');
  const status = page.getByTestId('save-status');
  await expect(status).toHaveAttribute('data-status', 'error');
  await expect(status).toContainText('Not saved');
  await expect(page.getByLabel('Full name')).toHaveValue('Full Storage');
  await page.getByRole('button', { name: 'Data and settings' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data (JSON)' }).click();
  expect((await dl).suggestedFilename()).toBe('CV-Full-Storage.json');
});

test('spellcheck follows the CV language', async ({ page }) => {
  await openEmptyEditor(page);
  await expect(page.locator('input[name=fullName]')).toHaveAttribute('lang', 'en');
  await page.getByRole('radiogroup', { name: 'CV language' }).getByText('Français').click();
  await expect(page.locator('input[name=fullName]')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('input[name=fullName]')).toHaveAttribute('spellcheck', 'true');
  await goToStep(page, 'Summary');
  await expect(page.getByLabel('Professional summary')).toHaveAttribute('lang', 'fr');
});

test('the review warns about a name without capitals and English text in a French CV', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByRole('radiogroup', { name: 'CV language' }).getByText('Français').click();
  await page.getByLabel('Full name').fill('marie dupont');
  await goToStep(page, 'Summary');
  await page.getByLabel('Professional summary').fill('I am a nurse with experience in the care of children and the elderly.');
  await goToStep(page, 'Review');
  await expect(page.getByText('Your name has no capital letters')).toBeVisible();
  await expect(page.getByText('Text in another language')).toBeVisible();
  await page.getByText('Your name has no capital letters').locator('xpath=ancestor::li').getByRole('button').click();
  await expect(page.locator('input[name=fullName]')).toBeFocused();
  // Never changed automatically.
  await expect(page.locator('input[name=fullName]')).toHaveValue('marie dupont');
});

test.describe('390px screen', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('every step, the CV list, the design popover and the welcome fit without horizontal scroll', async ({ page }) => {
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await page.goto('./en/editor');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    expect(await noOverflow()).toBe(true);
    await skipWelcome(page);
    await page.getByTestId('try-example').click();
    for (const step of ['Contact', 'Experience', 'Education', 'Skills', 'Summary', 'Sections', 'Design', 'Review']) {
      await page.getByRole('navigation', { name: 'CV steps' }).getByRole('button', { name: step }).click();
      await expect(page.getByRole('heading', { name: step, level: 2 })).toBeVisible();
      expect(await noOverflow(), step).toBe(true);
    }
    await page.getByTestId('library-button').click();
    const library = page.getByRole('dialog', { name: 'My CVs' });
    const box = await library.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await page.locator('[data-pick="name"]').click({ timeout: 15000 });
    const popover = page.getByTestId('color-popover');
    const p = await popover.boundingBox();
    expect(p!.x).toBeGreaterThanOrEqual(0);
    expect(p!.x + p!.width).toBeLessThanOrEqual(390);
    expect(await noOverflow()).toBe(true);
  });
});

test('JSON export and import carry the design, links, projects and custom sections; a refresh keeps them', async ({ page }) => {
  await openEmptyEditor(page);
  await page.getByLabel('Full name').fill('Round Trip');
  await addLink(page, 'GitHub', 'github.com/round-trip');
  await goToStep(page, 'Sections');
  await page.getByRole('button', { name: 'Awards' }).click();
  await page.getByRole('checkbox', { name: 'Show “Languages” on the CV' }).uncheck();
  await goToStep(page, 'Design');
  await page.getByRole('radio', { name: /Lato/ }).check();
  await page.getByTestId('colors-headings').getByTitle('Green').click();

  await page.reload();
  const before = await savedCV(page);
  expect(before.design).toMatchObject({ font: 'lato', colors: { headings: '#2f6b4f' } });

  await page.getByRole('button', { name: 'Data and settings' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data (JSON)' }).click();
  const json = await (await dl).path();
  await page.getByRole('button', { name: 'Data and settings' }).click();
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await expect(page.getByTestId('library-button')).toContainText('Untitled CV');

  await page.getByTestId('import-input').setInputFiles(json);
  await expect(page.getByTestId('library-button')).toContainText('Round Trip');
  const after = await savedCV(page);
  expect(after.design).toEqual(before.design);
  expect(after.links).toEqual(before.links);
  expect(after.customSections).toEqual(before.customSections);
  expect(after.layout).toEqual(before.layout);
});

test.describe('characters the PDF cannot show', () => {
  test('a note under the field, a review warning with a link, a confirmation before download that never blocks', async ({ page }) => {
    await openEmptyEditor(page);
    await page.getByLabel('Full name').fill('Élise Œuvray');
    // French accents, €, œ, typographic quotes and dashes never warn.
    await page.getByLabel('Job title or headline').fill('Ingénieure « qualité » – 12 000 € – l’œuvre…');
    await expect(page.getByTestId('glyph-note')).toHaveCount(0);

    await goToStep(page, 'Experience');
    const job = await addEntry(page, 'Add a job');
    await job.getByLabel('Job title').fill('Développeuse');
    await job.getByLabel('Employer').fill('Société محمد');
    const note = job.getByTestId('glyph-note');
    await expect(note).toContainText('The PDF cannot show these characters');
    await expect(note).toContainText('م ح د');
    await expect(job.getByLabel('Employer')).toHaveAccessibleDescription(/cannot show these characters/);

    // Searchable fields get the same note.
    await job.getByLabel('City').fill('الرباط');
    await page.keyboard.press('Escape');
    await expect(job.getByTestId('glyph-note')).toHaveCount(2);

    await goToStep(page, 'Review');
    const warning = page.getByText('Characters the PDF cannot show').first().locator('xpath=ancestor::li');
    await expect(warning).toContainText('Développeuse');
    await expect(warning).toContainText('م ح د');
    await warning.getByRole('button').click();
    await expect(page.locator('input[name=employer]')).toBeFocused();

    // Download asks first; "See in the review" goes there, "Download anyway" downloads.
    await page.getByTestId('download').click();
    const dialog = page.getByRole('dialog', { name: 'Some characters will be missing from the PDF' });
    await expect(dialog).toContainText('2 fields contain');
    await dialog.getByRole('button', { name: 'See in the review' }).click();
    await expect(page.getByRole('heading', { name: 'Review', level: 2 })).toBeVisible();
    const pdf = await downloadPdf(page, { exampleWarning: true });
    const text = flat(pdfText(pdf));
    expect(text).toContain('Société');
    expect(text).not.toMatch(/[؀-ۿ]/);
  });

  test('in French, after the example warning, the second confirmation still opens', async ({ page }) => {
    await page.goto('./fr/editor');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipWelcome(page);
    await page.getByTestId('try-example').click();
    await page.getByRole('navigation', { name: 'Étapes du CV' }).getByRole('button', { name: 'Profil' }).click();
    await page.getByLabel('Profil professionnel').fill('Bonjour مرحبا');
    await expect(page.getByTestId('glyph-note')).toContainText('Le PDF ne peut pas afficher ces caractères');

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Télécharger quand même' }).click();
    const dialog = page.getByRole('dialog', { name: 'Des caractères manqueront dans le PDF' });
    await expect(dialog).toContainText('Un champ contient');
    await dialog.getByRole('button', { name: 'Télécharger quand même' }).click();
    await downloadPromise;
  });
});
