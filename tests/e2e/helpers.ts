import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';

export interface Job {
  title: string;
  employer: string;
  city: string;
  start: [string, string];
  end?: [string, string];
  current?: boolean;
  description: string;
}

export interface Degree {
  degree: string;
  school: string;
  city: string;
  start: [string, string];
  end: [string, string];
  description?: string;
}

export interface FakeCV {
  contact: Record<'fullName' | 'headline' | 'email' | 'phone' | 'location' | 'linkedin', string> & { website?: string };
  summary: string;
  jobs: Job[];
  degrees: Degree[];
  courses: Array<{ name: string; institution: string; date: [string, string]; description?: string }>;
  skills: string[];
  languages: Array<{ name: string; level: string }>;
}

/** A new CV opens with optional welcome questions; most tests skip them. */
export async function skipWelcome(page: Page) {
  const dialog = page.getByRole('dialog', { name: /Let’s start your CV|Commençons votre CV/ });
  await dialog.getByRole('button', { name: /^(Skip|Passer)$/ }).click();
  await expect(page.locator('[name="welcome-fullName"]')).toHaveCount(0);
}

export async function openEmptyEditor(page: Page) {
  await page.goto('./en/editor');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipWelcome(page);
  await expect(page.getByRole('heading', { name: 'Contact', level: 2 })).toBeVisible();
}

export async function goToStep(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'CV steps' }).getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible();
}

/**
 * The entry that was just added receives focus, so we scope to it, by its id: the focus can
 * leave it later (in Safari, clicking a checkbox does not focus it).
 */
async function addEntry(page: Page, button: string): Promise<Locator> {
  await page.getByRole('button', { name: button, exact: true }).click();
  const focused = page.locator('li[data-entry]:focus-within');
  await expect(focused).toHaveCount(1);
  const id = await focused.getAttribute('data-entry');
  return page.locator(`li[data-entry="${id}"]`);
}

/**
 * The key that moves to the next control. Safari on macOS skips buttons and links with Tab
 * unless "Press Tab to highlight each item" is on; Option+Tab reaches them, as it does for its users.
 */
export function tabKey(browserName: string) {
  return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

/** Adds a link of the given type ("LinkedIn", "GitHub", "Portfolio" or "Other link"). */
export async function addLink(page: Page, kind: string, url: string, label = '') {
  const entry = await addEntry(page, 'Add a link');
  await entry.getByLabel('Type').selectOption({ label: kind });
  if (label) await entry.getByLabel('Label').fill(label);
  await entry.getByLabel('Address').fill(url);
}

async function fillDate(entry: Locator, legend: string, [month, year]: [string, string]) {
  if (month) await entry.getByLabel(`${legend}: Month`).selectOption(month);
  await entry.getByLabel(`${legend}: Year`).fill(year);
}

export async function fillCV(page: Page, cv: FakeCV) {
  const c = cv.contact;
  await page.getByLabel('Full name').fill(c.fullName);
  await page.getByLabel(/Job title or headline/).fill(c.headline);
  await page.getByLabel('Email').fill(c.email);
  await page.getByLabel('Phone').fill(c.phone);
  await page.getByLabel('City and country').fill(c.location);
  await page.keyboard.press('Escape');
  await addLink(page, 'LinkedIn', c.linkedin);
  if (c.website) await addLink(page, 'Portfolio', c.website);

  await goToStep(page, 'Experience');
  for (const job of cv.jobs) {
    const e = await addEntry(page, 'Add a job');
    await e.getByLabel('Job title').fill(job.title);
    await e.getByLabel('Employer').fill(job.employer);
    await e.getByLabel('City').fill(job.city);
    await page.keyboard.press('Escape');
    await fillDate(e, 'Start date', job.start);
    if (job.current) await e.getByLabel('I still work here').check();
    else if (job.end) await fillDate(e, 'End date', job.end);
    if (job.description) await e.getByLabel('Description').fill(job.description);
  }

  await goToStep(page, 'Education');
  for (const d of cv.degrees) {
    const e = await addEntry(page, 'Add a degree');
    await e.getByLabel('Degree').fill(d.degree);
    await e.getByLabel('School').fill(d.school);
    await e.getByLabel('City').fill(d.city);
    await page.keyboard.press('Escape');
    await fillDate(e, 'Start date', d.start);
    await fillDate(e, 'End date', d.end);
    if (d.description) await e.getByLabel(/Description/).fill(d.description);
  }
  for (const course of cv.courses) {
    const e = await addEntry(page, 'Add a course');
    await e.getByLabel('Course or certificate').fill(course.name);
    await e.getByLabel('Institution').fill(course.institution);
    await fillDate(e, 'Date', course.date);
    if (course.description) await e.getByLabel(/Description/).fill(course.description);
  }

  await goToStep(page, 'Skills');
  for (const skill of cv.skills) {
    const e = await addEntry(page, 'Add a skill');
    await e.getByLabel('Skill').fill(skill);
  }
  for (const lang of cv.languages) {
    const e = await addEntry(page, 'Add a language');
    await e.getByLabel('Language').fill(lang.name);
    await page.keyboard.press('Escape');
    await e.getByLabel('Level').selectOption({ label: lang.level });
  }

  await goToStep(page, 'Summary');
  await page.getByLabel('Professional summary').fill(cv.summary);
}

/**
 * Clicks "Download PDF" and returns the saved file path. With `exampleWarning`, confirms the
 * warning shown while the CV still contains example content.
 */
export async function downloadPdf(page: Page, { exampleWarning = false } = {}): Promise<string> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('download').click();
  if (exampleWarning) await page.getByRole('dialog').getByRole('button', { name: /Download anyway|Télécharger quand même/ }).click();
  const download = await downloadPromise;
  const dir = mkdtempSync(join(tmpdir(), 'cv-e2e-'));
  const file = join(dir, download.suggestedFilename());
  await download.saveAs(file);
  return file;
}

export function pdfText(file: string): string {
  return execFileSync('pdftotext', ['-enc', 'UTF-8', file, '-'], { encoding: 'utf8' });
}

/** Text with the page layout kept: shows hyphens and separators exactly where lines end. */
export function pdfLayoutText(file: string): string {
  return execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', file, '-'], { encoding: 'utf8' });
}

/** Every link target in the PDF, in page order, read with pdf.js. */
export async function pdfLinks(file: string): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)) });
  const doc = await task.promise;
  const out: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    for (const a of await page.getAnnotations()) if (a.subtype === 'Link' && a.url) out.push(a.url as string);
  }
  await task.destroy();
  return out;
}

/** The colour (as #rrggbb) of the first occurrence of a text in the PDF, read with MuPDF. */
export async function pdfTextColor(file: string, text: string): Promise<string | null> {
  const mupdf = await import('mupdf');
  const doc = mupdf.Document.openDocument(new Uint8Array(readFileSync(file)), 'application/pdf');
  const chars: Array<{ c: string; color: number[] }> = [];
  for (let n = 0; n < doc.countPages(); n++) {
    doc.loadPage(n).toStructuredText('preserve-whitespace').walk({ onChar: (c, _o, _f, _s, _q, color) => chars.push({ c, color: [...color] }) });
  }
  const i = chars.map((ch) => ch.c).join('').indexOf(text);
  if (i < 0) return null;
  const hex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${chars[i]!.color.map(hex).join('')}`;
}

/** Fonts embedded in the PDF, from poppler's pdffonts. */
export function pdfFonts(file: string): string {
  return execFileSync('pdffonts', [file], { encoding: 'utf8' });
}

/** Number of images in the PDF, from poppler's pdfimages. */
export function pdfImageCount(file: string): number {
  const out = execFileSync('pdfimages', ['-list', file], { encoding: 'utf8' });
  return out.split('\n').slice(2).filter((l) => l.trim()).length;
}

export function pdfInfo(file: string): { pages: number; size: string } {
  const out = execFileSync('pdfinfo', [file], { encoding: 'utf8' });
  return {
    pages: Number(/Pages:\s+(\d+)/.exec(out)?.[1]),
    size: /Page size:\s+(.+)/.exec(out)?.[1] ?? '',
  };
}

/** Collapses all whitespace (line wraps, page breaks) so content can be matched exactly. */
export const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
