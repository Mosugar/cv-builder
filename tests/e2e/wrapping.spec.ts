import { expect, test } from '@playwright/test';
import { downloadPdf, fillCV, flat, openEmptyEditor, pdfLayoutText, pdfLinks, pdfText, type FakeCV } from './helpers';

const URL = 'https://github.com/test-max-oyelaran-featherstonehaugh-portfolio-very-long-url/projects';
const LONG_SKILL = 'Supercalifragilisticexpialidociousframeworkexpertise';
// Wider than a full line: it has to break somewhere, but never with an added hyphen.
const HUGE = 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(3);

const cv: FakeCV = {
  contact: {
    fullName: 'Wrap Test',
    headline: 'Engineer',
    email: 'wrap.test@example.com',
    phone: '+44 7700 900999',
    location: 'Bristol, United Kingdom',
    linkedin: 'linkedin.com/in/test-wrap',
    website: URL,
  },
  summary: 'Summary  with   several    spaces between words, typed by mistake.',
  jobs: [
    {
      title: 'Engineer',
      employer: 'Fictional Ltd',
      city: 'Bath',
      start: ['01', '2020'],
      current: true,
      description: `Built  the  thing with double spaces\nToken ${HUGE} end`,
    },
  ],
  degrees: [],
  courses: [],
  skills: ['TypeScript', 'Go', 'PostgreSQL', 'Kubernetes', 'AWS', 'System design', 'Observability', LONG_SKILL, 'Terraform'],
  languages: [
    { name: 'English', level: 'Native' },
    { name: 'French', level: 'Intermediate' },
  ],
};

test('long URLs and words wrap cleanly, with no added hyphens or dangling separators', async ({ page }) => {
  await openEmptyEditor(page);
  await fillCV(page, cv);
  const file = await downloadPdf(page);
  const layout = pdfLayoutText(file);
  const lines = layout.split('\n').map((l) => l.trim()).filter(Boolean);

  // The address is shown short (no https://), whole, on a single line, and opens the full URL.
  const short = URL.replace('https://', '');
  expect(lines.some((l) => l.includes(short)), layout).toBe(true);
  expect(layout).not.toContain('https://');
  expect(await pdfLinks(file)).toContain(URL);
  // A long word that fits on a line is never split.
  expect(lines.some((l) => l.includes(LONG_SKILL)), layout).toBe(true);

  for (const line of lines) {
    expect(line, 'line ends with an added hyphen').not.toMatch(/[|·,]\s*-$|\s-$/);
    expect(line, 'separator left at the end of a line').not.toMatch(/[|·]$/);
    expect(line, 'separator at the start of a line').not.toMatch(/^[|·]/);
  }
  // The word wider than a line is split without hyphens: its letters are all there, in order.
  const joined = lines.join('');
  expect(joined.replace(/\s/g, '')).toContain(HUGE);
  expect(layout).not.toMatch(/Pneumono\S*-\n/);

  // All skills still arrive in order.
  const t = flat(pdfText(file));
  let at = -1;
  for (const s of cv.skills) {
    const i = t.indexOf(s, at + 1);
    expect(i, s).toBeGreaterThan(at);
    at = i;
  }
  expect(t).toContain('Summary with several spaces between words');
});
