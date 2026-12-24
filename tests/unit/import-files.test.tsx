// @vitest-environment node
/// <reference types="node" />
// Fictional CVs in other layouts, a LinkedIn profile, a scan and Word files: what software reads,
// how it is sorted, and that no word is ever lost on the way.
import { mkdirSync, writeFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { LEVEL_LABELS } from '../../src/cv/format';
import { extractDocx } from '../../src/import/docx';
import { PDF_OPTIONS, extractPdf } from '../../src/import/pdf';
import { countWords, problems, sniff } from '../../src/import/read';
import { sortLines, type Draft } from '../../src/import/sort';
import { DATE_WORDS } from '../../src/import/text';
import { ImportError, type Extracted } from '../../src/import/types';
import * as F from './import-fixtures';

beforeAll(F.registerTestFonts);

async function pdf(buffer: Buffer | Promise<Buffer>) {
  const task = getDocument({ data: new Uint8Array(await buffer), ...PDF_OPTIONS });
  const extracted = await extractPdf(await task.promise);
  await task.destroy();
  return { extracted, draft: sortLines(extracted.lines) };
}

async function word(buffer: Buffer) {
  const extracted = await extractDocx(new Uint8Array(buffer));
  return { extracted, draft: sortLines(extracted.lines) };
}

const tokens = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Words that only label what follows ("Tél. :"), "at" in "Developer at Company", and LinkedIn's
// link and level names, which become a link type and a language level.
const LABELS = new Set(['at', 'chez', 'aujourd', 'hui', 'tél', 'tel', 'email', 'e', 'mail', 'linkedin', 'personal', 'professional', 'working', 'native', 'or', 'bilingual', 'capacité', 'professionnelle', 'complète', 'bilingue', 'ou', 'langue', 'natale']);

/** Every word read from the file that is in no field and not in the "unplaced" list. */
function lostWords({ extracted, draft }: { extracted: Extracted; draft: Draft }): string[] {
  const { contact, links, summary, experience, education, projects, skills, languages, courses, customSections, custom, settings } = draft.cv;
  const content = { contact, links, summary, experience, education, projects, skills, languages, courses, customSections, custom };
  const levels = languages.map((l) => (l.level ? LEVEL_LABELS[settings.cvLanguage][l.level] : ''));
  const strings = (v: unknown): string[] =>
    typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
  const kept = new Set(tokens([...strings(content), ...levels, ...draft.unplaced.map((u) => u.text)].join(' ')));
  const lost: string[] = [];
  extracted.lines.forEach((l, i) => {
    if (draft.origin[i] === 'heading') return;
    for (const w of tokens(l.text)) if (!kept.has(w) && !DATE_WORDS.test(w) && !LABELS.has(w)) lost.push(w);
  });
  return lost;
}

const titles = (d: Draft) => d.cv.experience.map((e) => [e.title, e.employer, e.city]);

describe('fictional CVs', () => {
  it('a French one-column CV with dates on the right', async () => {
    const r = await pdf(F.oneColumnFr());
    expect(problems(r.extracted)).toEqual([]);
    const { cv } = r.draft;
    expect(cv.settings.cvLanguage).toBe('fr');
    expect(cv.contact).toEqual({
      fullName: 'Camille Marchand',
      headline: 'Responsable logistique',
      email: 'camille.marchand@example.com',
      phone: '06 12 34 56 78',
      location: '44000 Nantes',
    });
    expect(titles(r.draft)).toEqual([
      ['Responsable logistique', 'Transports Fictifs', 'Nantes'],
      ['Chef d’équipe', 'Entrepôt Exemple', 'Rennes'],
    ]);
    expect(cv.experience[0]).toMatchObject({ start: { month: '09', year: '2019' }, current: true });
    expect(cv.experience[0]!.description).toBe('Pilotage de l’entrepôt et des inventaires tournants\nBaisse de 18 % des erreurs de préparation');
    expect(cv.education.map((e) => [e.degree, e.school, e.start.year, e.end.year])).toEqual([
      ['Master Logistique', 'Université Fictive de Nantes', '2014', '2016'],
      ['Licence Gestion', 'Université Fictive de Rennes', '2011', '2014'],
    ]);
    expect(cv.skills.map((s) => s.name)).toEqual(['Excel', 'SAP', 'WMS Reflex', 'Gestion des stocks', 'Management d’équipe']);
    expect(cv.languages.map((l) => [l.name, l.level])).toEqual([
      ['Anglais', 'fluent'],
      ['Espagnol', 'basic'],
    ]);
    expect(cv.customSections.map((s) => s.title)).toEqual(['CENTRES D’INTÉRÊT']);
    expect(r.draft.unplaced).toEqual([]);
    expect(lostWords(r)).toEqual([]);
  });

  it('an English CV in two columns: columns are read one after the other, and named as a problem', async () => {
    const r = await pdf(F.twoColumnsEn());
    expect(problems(r.extracted)).toEqual([{ kind: 'columns', pages: [1] }]);
    // Read line by line, the two columns are mixed together: the name sits between skills.
    const raw = r.extracted.raw.join('\n');
    expect(raw.indexOf('Priya Fictional')).toBeLessThan(raw.indexOf('LANGUAGES'));
    const { cv } = r.draft;
    expect(cv.contact).toEqual({
      fullName: 'Priya Fictional',
      headline: 'Product Designer',
      email: 'priya.fictional@example.com',
      phone: '+44 7700 900456',
      location: 'Bristol, United Kingdom',
    });
    expect(cv.links.map((l) => [l.kind, l.url])).toEqual([['linkedin', 'linkedin.com/in/priya-fictional']]);
    expect(titles(r.draft)).toEqual([
      ['Senior Product Designer', 'Fictional Health', 'Bristol'],
      ['Product Designer', 'Example Council', 'Bath'],
    ]);
    expect(cv.skills.map((s) => s.name)).toEqual(['Figma', 'User research', 'Prototyping', 'Accessibility (WCAG 2.2)']);
    expect(cv.languages.map((l) => [l.name, l.level])).toEqual([
      ['English', 'native'],
      ['Spanish', 'intermediate'],
    ]);
    expect(r.draft.unplaced).toEqual([]);
    expect(lostWords(r)).toEqual([]);
  });

  for (const lang of ['en', 'fr'] as const) {
    it(`a LinkedIn profile saved as PDF (${lang})`, async () => {
      const r = await pdf(F.linkedin(lang));
      expect(r.draft.linkedin).toBe(true);
      const { cv } = r.draft;
      expect(cv.settings.cvLanguage).toBe(lang);
      expect(cv.contact).toMatchObject({ fullName: 'Jordan Fictional', email: 'jordan.fictional@example.com', location: 'Lyon, Auvergne-Rhône-Alpes, France' });
      expect(cv.contact.headline).toMatch(/^Product Manager (at|chez) Fictional Apps$/);
      expect(cv.links.map((l) => [l.kind, l.url])).toEqual([
        ['linkedin', 'www.linkedin.com/in/jordan-fictional-0a1b2c'],
        ['portfolio', 'jordan-fictional.dev'],
      ]);
      // Company first, then the job title; a second role at the same company keeps its name.
      expect(titles(r.draft)).toEqual([
        ['Product Manager', 'Fictional Apps', 'Lyon, Auvergne-Rhône-Alpes, France'],
        ['Senior Product Owner', 'Example Studio', 'Paris, Île-de-France, France'],
        ['Product Owner', 'Example Studio', ''],
      ]);
      expect(cv.experience.map((e) => [e.start, e.end, e.current])).toEqual([
        [{ month: '03', year: '2021' }, { month: '', year: '' }, true],
        [{ month: '01', year: '2019' }, { month: '02', year: '2021' }, false],
        [{ month: '01', year: '2017' }, { month: '12', year: '2018' }, false],
      ]);
      const third = cv.experience[2]!.id;
      expect(r.draft.uncertain).toContain(`experience.${third}.employer`);
      expect(cv.education.map((e) => [e.school, e.start.year, e.end.year])).toEqual([['Université Fictive', '2014', '2016']]);
      expect(cv.skills.map((s) => s.name)).toEqual(['Product Management', 'Roadmapping', 'SQL']);
      expect(cv.languages.map((l) => l.level)).toEqual(lang === 'en' ? ['advanced', 'native'] : ['fluent', 'native']);
      // LinkedIn's level names are close to ours but not the same words: they are marked for checking.
      for (const l of cv.languages) expect(r.draft.uncertain).toContain(`languages.${l.id}`);
      expect(cv.courses.map((c) => c.name)).toEqual(['Scrum Master Fundamentals']);
      expect(r.draft.unplaced.map((u) => [u.text, u.pageNumber])).toEqual([[lang === 'en' ? 'Page 1 of 1' : 'Page 1 sur 1', true]]);
      expect(lostWords(r)).toEqual([]);
    });
  }

  it('a scanned CV has no text: 0 words, and that is the only problem named', async () => {
    const r = await pdf(F.imageOnly());
    expect(countWords(r.extracted.raw)).toBe(0);
    expect(problems(r.extracted)).toEqual([{ kind: 'noText' }]);
  });

  it('a French Word file: header, title style, text box, tabs and lists', async () => {
    const r = await word(F.wordFr());
    const { cv } = r.draft;
    expect(cv.settings.cvLanguage).toBe('fr');
    expect(cv.contact).toEqual({
      fullName: 'Nadia Benali-Fictive',
      headline: 'Infirmière diplômée d’État',
      email: 'nadia.fictive@example.com',
      phone: '07 11 22 33 44',
      location: 'Toulouse, France',
    });
    // The text box is read once, not twice.
    expect(r.extracted.raw.filter((l) => l === 'Toulouse, France')).toHaveLength(1);
    expect(titles(r.draft)).toEqual([
      ['Infirmière', 'Clinique Fictive', 'Toulouse'],
      ['Infirmière', 'Hôpital Exemple', 'Albi'],
    ]);
    expect(cv.experience[0]!.description).toBe('Soins post-opératoires pour 12 patients par jour\nFormation des nouveaux arrivants');
    expect(cv.education.map((e) => [e.degree, e.school, e.city])).toEqual([['Diplôme d’État d’infirmier', 'IFSI Fictif', 'Toulouse']]);
    expect(cv.languages.map((l) => [l.name, l.level])).toEqual([
      ['Français', 'native'],
      ['Arabe', 'fluent'],
      ['Anglais (B2)', ''],
    ]);
    expect(r.draft.unplaced).toEqual([]);
    expect(lostWords(r)).toEqual([]);
  });

  it('an English Word file: "Title at Company" and a project without dates', async () => {
    const r = await word(F.wordEn());
    const { cv } = r.draft;
    expect(cv.settings.cvLanguage).toBe('en');
    expect(cv.contact).toEqual({
      fullName: 'Sam Fictional',
      headline: 'Backend Developer',
      email: 'sam.fictional@example.com',
      phone: '+1 (555) 014-2398',
      location: 'Austin, TX, USA',
    });
    expect(cv.links.map((l) => [l.kind, l.url])).toEqual([['github', 'github.com/samfictional']]);
    expect(titles(r.draft)).toEqual([
      ['Backend Developer', 'Example Payments', ''],
      ['Junior Developer', 'Fictional Retail', ''],
    ]);
    expect(cv.projects.map((p) => [p.name, p.description])).toEqual([['Open data bike map', 'Shows free bikes in real time']]);
    expect(cv.skills.map((s) => s.name)).toEqual(['Go', 'PostgreSQL', 'Kafka', 'Docker', 'Kubernetes']);
    expect(r.draft.unplaced).toEqual([]);
    expect(lostWords(r)).toEqual([]);
  });
  it('a Word file with entries in a lower heading level than their sections', async () => {
    const r = await word(F.wordHeadingLevels());
    const { cv } = r.draft;
    expect(cv.contact.fullName).toBe('Lou Fictive');
    expect(cv.customSections).toEqual([]);
    expect(titles(r.draft)).toEqual([
      ['Libraire', 'Librairie Fictive', 'Nantes'],
      ['Vendeur', 'Magasin Exemple', 'Rennes'],
    ]);
    expect(cv.education.map((e) => [e.degree, e.school, e.city])).toEqual([['Licence Lettres', 'Université Fictive', 'Nantes']]);
    expect(r.draft.unplaced).toEqual([]);
  });
});

describe('text that fits nowhere', () => {
  it('stays in the unplaced list, and personal details are never taken for a job title', async () => {
    const p = (t: string, bold = false) => `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    const body = ['Lucas Fictif', 'Né le 12/03/1995 à Lille', 'Permis B, véhicule personnel', 'lucas.fictif@example.com', 'Expérience', 'Vendeur, Magasin Exemple', '2019 – 2022', 'Conseil client et encaissement']
      .map((t, i) => p(t, i === 0 || t === 'Vendeur, Magasin Exemple'))
      .join('');
    const r = await word(F.zip({ 'word/document.xml': `<w:document xmlns:w="w"><w:body>${body}</w:body></w:document>` }));
    expect(r.draft.cv.contact).toMatchObject({ fullName: 'Lucas Fictif', headline: '', email: 'lucas.fictif@example.com' });
    // Without sizes in the file, the name is a guess.
    expect(r.draft.uncertain).toContain('contact.fullName');
    expect(r.draft.unplaced.map((u) => u.text)).toEqual(['Né le 12/03/1995 à Lille', 'Permis B, véhicule personnel']);
    expect(titles(r.draft)).toEqual([['Vendeur', 'Magasin Exemple', '']]);
    expect(lostWords(r)).toEqual([]);
  });
});

describe('places after a name', () => {
  const doc = (paragraphs: Array<[string, boolean]>) =>
    F.zip({
      'word/document.xml': `<w:document xmlns:w="w"><w:body>${paragraphs
        .map(([t, bold]) => `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`)
        .join('')}</w:body></w:document>`,
    });

  it('"Employer, City, Country" and "School, City, Country" keep only the name, and the place goes to the city', async () => {
    const r = await word(
      doc([
        ['Ana Fictive', true],
        ['Expérience', true],
        ['Comptable', true],
        ['Cabinet Fictif, Saint-Denis, Île-de-France', false],
        ['2020 – 2022', false],
        ['Analyste', true],
        ['Banque Exemple, Lyon, France', false],
        ['2018 – 2020', false],
        ['Formation', true],
        ['Master Finance', true],
        ['Université Fictive, Orsay, Ile de France', false],
        ['2016 – 2018', false],
        ['Licence Gestion', true],
        ['École Exemple, Évry, Essonne', false],
        ['2013 – 2016', false],
      ]),
    );
    const { experience, education } = r.draft.cv;
    expect(experience.map((e) => [e.employer, e.city])).toEqual([
      ['Cabinet Fictif', 'Saint-Denis, Île-de-France'],
      ['Banque Exemple', 'Lyon, France'],
    ]);
    expect(education.map((e) => [e.school, e.city])).toEqual([
      ['Université Fictive', 'Orsay, Ile de France'],
      ['École Exemple', 'Évry, Essonne'],
    ]);
    // Sure places are not marked; "Évry, Essonne" (a department, not a known region) is.
    expect(r.draft.uncertain.filter((k) => k.endsWith('.city'))).toEqual([`education.${education[1]!.id}.city`]);
    expect(lostWords(r)).toEqual([]);
  });

  it('a region alone under the name is the location', async () => {
    const r = await word(doc([['Ana Fictive', true], ['Comptable', false], ['ana@example.com', false], ['Ile de France', false]]));
    expect(r.draft.cv.contact).toMatchObject({ headline: 'Comptable', location: 'Ile de France' });
    expect(r.draft.uncertain).not.toContain('contact.location');
    expect(r.draft.unplaced).toEqual([]);
  });
});

describe('what cannot be read', () => {
  it('recognises files by their content, not their name', async () => {
    expect(sniff(new Uint8Array(await F.oneColumnFr()))).toBe('pdf');
    expect(sniff(new Uint8Array(F.wordEn()))).toBe('zip');
    expect(sniff(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe('oldWord');
    expect(sniff(new TextEncoder().encode('just some text'))).toBe(null);
  });

  it('a zip that is not a Word file, and a broken zip, are refused with a reason', async () => {
    await expect(extractDocx(new Uint8Array(F.zip({ 'content.xml': '<office/>' })))).rejects.toMatchObject({ code: 'wrongType' });
    await expect(extractDocx(new Uint8Array(F.wordEn().subarray(0, 200)))).rejects.toBeInstanceOf(ImportError);
  });

  it('a password-protected PDF does not open without its password', async () => {
    const task = getDocument({ data: new Uint8Array(await F.passwordProtected()), ...PDF_OPTIONS });
    await expect(task.promise).rejects.toMatchObject({ name: 'PasswordException' });
  });

  it('names broken letters: joined letters (ligatures), unknown characters and spaced-out letters', () => {
    const ex: Extracted = { kind: 'pdf', pages: 1, columnPages: [], lines: [], raw: ['Ofﬁce manager', 'C u r r i c u l u m', 'Caf� crème', 'All good here'] };
    expect(problems(ex)).toEqual([{ kind: 'brokenLetters', examples: ['Ofﬁce manager', 'C u r r i c u l u m', 'Caf� crème'] }]);
  });
});

// Writes the files used by the end-to-end tests.
describe.runIf(process.env.WRITE_FIXTURES)('fixture files', () => {
  it('writes them', async () => {
    const dir = 'tests/fixtures/import';
    mkdirSync(dir, { recursive: true });
    const files: Record<string, Buffer | Promise<Buffer>> = {
      'one-column-fr.pdf': F.oneColumnFr(),
      'two-columns-en.pdf': F.twoColumnsEn(),
      'linkedin-en.pdf': F.linkedin('en'),
      'linkedin-fr.pdf': F.linkedin('fr'),
      'scan.pdf': F.imageOnly(),
      'password.pdf': F.passwordProtected(),
      'damaged.pdf': F.damaged(),
      'cv-fr.docx': F.wordFr(),
      'cv-en.docx': F.wordEn(),
    };
    for (const [name, data] of Object.entries(files)) writeFileSync(`${dir}/${name}`, await data);
  });
});
