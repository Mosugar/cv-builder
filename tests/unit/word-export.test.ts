// @vitest-environment node
/// <reference types="node" />
// The Word file: a valid package, the same content and order as the PDF, real styles and lists,
// only safe links, and every field back in its place when it is imported again.
import { strFromU8, unzipSync } from 'fflate';
// @ts-expect-error -- jsdom ships no type declarations; only its XML parser is used here.
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { newId } from '../../src/cv/defaults';
import { wordFont } from '../../src/cv/design';
import { exampleCV } from '../../src/cv/example';
import type { CV, SectionId } from '../../src/cv/types';
import { extractDocx } from '../../src/import/docx';
import { sortLines } from '../../src/import/sort';
import { buildCvDocx, xmlSafe } from '../../src/word/exportDocx';
import { expectSame, fullCV } from './full-cv';
import { photoData } from './import-fixtures';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const parser: DOMParser = new new JSDOM('').window.DOMParser();

interface Docx {
  files: Record<string, string>;
  doc: Document;
  /** Each body paragraph: its style, its text, whether it is a list item, and its links. */
  paragraphs: Array<{ style: string; text: string; bullet: boolean; keepNext: boolean; links: string[] }>;
  text: string;
}

function parse(xml: string): Document {
  const doc = parser.parseFromString(xml, 'application/xml');
  expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
  return doc;
}

async function open(cv: CV): Promise<Docx> {
  const zip = unzipSync(await buildCvDocx(cv));
  const files = Object.fromEntries(Object.entries(zip).map(([name, bytes]) => [name, strFromU8(bytes)]));
  const doc = parse(files['word/document.xml']!);
  const rels = parse(files['word/_rels/document.xml.rels']!);
  const target = (id: string) => [...rels.getElementsByTagName('Relationship')].find((r) => r.getAttribute('Id') === id)?.getAttribute('Target') ?? '';
  const paragraphs = [...doc.getElementsByTagNameNS(W, 'p')].map((p) => ({
    style: p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') ?? '',
    text: [...p.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join(''),
    bullet: p.getElementsByTagNameNS(W, 'numPr').length > 0,
    keepNext: p.getElementsByTagNameNS(W, 'keepNext').length > 0,
    links: [...p.getElementsByTagNameNS(W, 'hyperlink')].map((h) => target(h.getAttributeNS(R, 'id') ?? '')),
  }));
  return { files, doc, paragraphs, text: paragraphs.map((p) => p.text).join('\n') };
}

async function importBack(cv: CV) {
  const extracted = await extractDocx(await buildCvDocx(cv));
  return sortLines(extracted.lines);
}

describe('the Word file', () => {
  it('is a valid package whose every XML part parses', async () => {
    const { files } = await open(fullCV('fr'));
    for (const [name, xml] of Object.entries(files)) if (name.endsWith('.xml') || name.endsWith('.rels')) parse(xml);
    expect(files['[Content_Types].xml']).toContain('wordprocessingml.document.main+xml');
  });

  it('has every field, in the same order as the PDF, with real Word styles', async () => {
    const { paragraphs } = await open(fullCV('fr'));
    const shown = paragraphs.map((p) => [p.bullet ? '•' : p.style, p.text]);
    expect(shown).toEqual([
      ['Title', 'Élise Garçon-Œuvray'],
      ['Subtitle', 'Chargée d’affaires à Saint-Étienne'],
      ['Contact', 'elise.garcon@example.com | +33 6 12 34 56 78 | Saint-Étienne, France | linkedin.com/in/test-person | github.com/test-person | Behance: behance.net/test-person'],
      ['Heading1', 'Profil'],
      ['', 'Chargée d’affaires avec huit ans d’expérience dans des PME industrielles. Je suis les flux financiers, je négocie avec les fournisseurs et je prépare les clôtures mensuelles avec les équipes comptables, en France et à l’étranger.'],
      ['Heading1', 'Expérience professionnelle'],
      ['Heading2', 'Chargée d’affaires'],
      ['EntryDetails', 'Office fictif, Lyon'],
      ['EntryDetails', 'mars 2021 – Aujourd’hui'],
      ['•', 'Flux financiers suivis chaque semaine pour quarante fournisseurs, avec un tableau de bord partagé et des alertes en cas de retard'],
      ['•', 'Offre réfléchie, déjà signée'],
      ['Heading2', 'Assistante comptable'],
      ['EntryDetails', 'Cabinet Martin & Associés, Mérignac'],
      ['EntryDetails', 'sept. 2018 – févr. 2021'],
      ['•', 'Tenue de la comptabilité de petites entreprises'],
      ['Heading2', 'Stagiaire'],
      ['EntryDetails', 'Atelier fictif'],
      ['EntryDetails', '2017 – 2018'],
      ['Heading1', 'Projets'],
      ['Heading2', 'Fiche efficace'],
      ['EntryDetails', 'Conception · github.com/test-person/tracker'],
      ['EntryDetails', '2023 – 2024'],
      ['', 'Technologies : TypeScript, React'],
      ['•', 'Affichage fluide des factures'],
      ['Heading1', 'Formation'],
      ['Heading2', 'Master Finance'],
      ['EntryDetails', 'Université fictive, Grenoble'],
      ['EntryDetails', 'sept. 2016 – juin 2018'],
      ['•', 'Mémoire sur les délais de paiement'],
      ['Heading2', 'BTS Comptabilité et gestion'],
      ['EntryDetails', 'Lycée Camille-Rivaud'],
      ['EntryDetails', '2014 – 2016'],
      ['Heading1', 'Compétences'],
      ['', 'Comptabilité fournisseurs · Rapprochement bancaire · Sage 100 · Excel (RECHERCHEV, tableaux croisés dynamiques) · Négociation'],
      ['Heading1', 'Langues'],
      ['', 'Français – Langue maternelle · Anglais – Courant · Espagnol – Notions · Italien'],
      ['Heading1', 'Cours et certifications'],
      ['Heading2', 'Gestion de trésorerie'],
      ['EntryDetails', 'Organisme fictif'],
      ['EntryDetails', 'mai 2022'],
      ['Heading2', 'Excel'],
      ['EntryDetails', '2020'],
      ['•', 'Tableaux croisés dynamiques'],
      ['Heading1', 'Bénévolat'],
      ['Heading2', 'Trésorière'],
      ['EntryDetails', 'Banque alimentaire fictive'],
      ['EntryDetails', '2019 – Aujourd’hui'],
      ['•', 'Comptes annuels de l’association'],
    ]);
  });

  it('uses the English headings, dates and levels for an English CV', async () => {
    const { paragraphs } = await open(fullCV('en'));
    const text = paragraphs.map((p) => p.text);
    for (const t of ['Summary', 'Experience', 'Mar 2021 – Present', 'Technologies: TypeScript, React', 'English – Native · French – Fluent · Spanish – Basic · Italian', 'Courses and certifications', 'Side quests']) {
      expect(text).toContain(t);
    }
  });

  it('follows the order the user chose and leaves hidden sections out', async () => {
    const base = fullCV('fr');
    const custom = `custom:${base.customSections[0]!.id}` as SectionId;
    const cv: CV = { ...base, layout: { order: ['skills', 'summary', custom, 'experience', 'projects', 'education', 'languages', 'courses'], hidden: ['projects', 'languages', custom] } };
    const { paragraphs, text } = await open(cv);
    expect(paragraphs.filter((p) => p.style === 'Heading1').map((p) => p.text)).toEqual(['Compétences', 'Profil', 'Expérience professionnelle', 'Formation', 'Cours et certifications']);
    for (const gone of ['Projets', 'Fiche efficace', 'github.com/test-person/tracker', 'Langues', 'Anglais', 'Bénévolat', 'Trésorière']) expect(text).not.toContain(gone);
  });

  it('keeps an entry’s title, details and date with its first line', async () => {
    const { paragraphs } = await open(fullCV('en'));
    const i = paragraphs.findIndex((p) => p.text === 'Accounts Payable Lead');
    // Heading 2 and the details style keep with the next paragraph through their style.
    expect(paragraphs.slice(i, i + 3).map((p) => p.style)).toEqual(['Heading2', 'EntryDetails', 'EntryDetails']);
    const { files } = await open(fullCV('en'));
    const styles = parse(files['word/styles.xml']!);
    for (const id of ['Heading1', 'Heading2', 'EntryDetails']) {
      const style = [...styles.getElementsByTagNameNS(W, 'style')].find((s) => s.getAttributeNS(W, 'styleId') === id)!;
      expect(style.getElementsByTagNameNS(W, 'keepNext')).toHaveLength(1);
    }
    // The technologies line of a project waits for its first bullet too; the last line of an entry does not.
    const tech = paragraphs.find((p) => p.text.startsWith('Technologies'))!;
    expect(tech.keepNext).toBe(true);
    expect(paragraphs.filter((p) => p.bullet).every((p) => !p.keepNext)).toBe(true);
  });

  it('makes real bullet lists', async () => {
    const { files, paragraphs } = await open(fullCV('en'));
    expect(paragraphs.filter((p) => p.bullet).map((p) => p.text)).toContain('Cut late payments by 30%');
    expect(files['word/numbering.xml']).toMatch(/<w:numFmt w:val="bullet"\/>/);
  });

  it('writes clickable links for http, https, mailto and tel only', async () => {
    const base = fullCV('fr');
    const cv: CV = {
      ...base,
      links: [
        ...base.links,
        { id: newId(), kind: 'custom', label: 'Piège', url: 'javascript:alert(1)' },
        { id: newId(), kind: 'custom', label: 'Data', url: 'data:text/html,<b>x</b>' },
        { id: newId(), kind: 'custom', label: 'FTP', url: 'ftp://example.com/cv' },
      ],
      projects: [{ ...base.projects[0]!, url: 'vbscript:msgbox(1)' }],
    };
    const { paragraphs, files } = await open(cv);
    expect(paragraphs.flatMap((p) => p.links)).toEqual([
      'mailto:elise.garcon@example.com',
      'tel:+33612345678',
      'https://www.linkedin.com/in/test-person/',
      'https://github.com/test-person',
      'https://behance.net/test-person',
    ]);
    // The text is still shown, only not clickable.
    expect(paragraphs[2]!.text).toContain('Piège: javascript:alert(1) | Data: data:text/html,<b>x</b> | FTP: ftp://example.com/cv');
    expect(paragraphs.find((p) => p.text.startsWith('Conception'))!.text).toBe('Conception · vbscript:msgbox(1)');
    const external = [...files['word/_rels/document.xml.rels']!.matchAll(/Target="([^"]*)" TargetMode="External"/g)].map((m) => m[1]!);
    expect(external.length).toBe(5);
    for (const href of external) expect(href).toMatch(/^(https?:\/\/|mailto:|tel:)/);
  });

  it('links a project’s address', async () => {
    const { paragraphs } = await open(fullCV('en'));
    expect(paragraphs.find((p) => p.text.startsWith('Design ·'))!.links).toEqual(['https://github.com/test-person/tracker']);
  });

  it('keeps & < > quotes, accents and emoji exactly as typed, and the file stays valid', async () => {
    const base = fullCV('fr');
    const name = 'Zoé & <Bob> "Ünïcödé" l’été 🚀👩🏽‍💻';
    const bullet = '<script>alert("x")</script> & ]]> ok ✅';
    const cv: CV = {
      ...base,
      contact: { ...base.contact, fullName: name },
      experience: [{ ...base.experience[0]!, title: 'R&D <lead>', description: bullet }],
      customSections: [{ ...base.customSections[0]!, title: 'Prix & distinctions' }],
    };
    const { paragraphs, files } = await open(cv);
    expect(paragraphs[0]!.text).toBe(name);
    expect(paragraphs.map((p) => p.text)).toEqual(expect.arrayContaining(['R&D <lead>', bullet, 'Prix & distinctions']));
    expect(files['docProps/core.xml']).toContain('<dc:creator>Zoé &amp; &lt;Bob&gt; &quot;Ünïcödé&quot; l’été 🚀👩🏽‍💻</dc:creator>');
  });

  it('drops only the invisible characters XML cannot hold', async () => {
    const control = String.fromCharCode(1) + String.fromCharCode(0x1f);
    expect(xmlSafe(`a${control}b\tc 🚀`)).toBe('ab\tc 🚀');
    expect(xmlSafe(`x${String.fromCharCode(0xd800)}y`)).toBe('xy');
    const base = fullCV('en');
    const { paragraphs } = await open({ ...base, contact: { ...base.contact, headline: `Senior${control} Specialist` } });
    expect(paragraphs[1]!.text).toBe('Senior Specialist');
  });

  it('leaves no trace of empty fields', async () => {
    const base = fullCV('en');
    const cv: CV = {
      ...base,
      contact: { ...base.contact, headline: '', phone: '  ', location: '' },
      links: [],
      summary: '\n  \n',
      experience: [{ ...base.experience[0]!, city: '', description: '' }, { ...base.experience[1]!, title: '', employer: '', city: '', description: '', start: { month: '', year: '' }, end: { month: '', year: '' }, current: false }],
      projects: [],
      courses: [],
      custom: [],
    };
    const { paragraphs } = await open(cv);
    expect(paragraphs.every((p) => p.text.trim() !== '')).toBe(true);
    expect(paragraphs.slice(0, 4).map((p) => p.text)).toEqual(['Morgan O’Neill', 'morgan.oneill@example.org', 'Experience', 'Accounts Payable Lead']);
    for (const gone of ['Summary', 'Projects', 'Courses and certifications', 'Side quests', ' | ']) expect(paragraphs.map((p) => p.text).join('\n')).not.toContain(gone);
  });

  it('makes a valid, empty file from an empty CV', async () => {
    const base = fullCV('en');
    const empty: CV = { ...base, contact: { fullName: '', headline: '', email: '', phone: '', location: '' }, links: [], summary: '', experience: [], education: [], projects: [], skills: [], languages: [], courses: [], customSections: [], custom: [] };
    const { paragraphs, files } = await open(empty);
    expect(paragraphs.map((p) => p.text)).toEqual(['']);
    expect(files['docProps/core.xml']).toContain('<dc:title>CV</dc:title>');
    expect(files['docProps/core.xml']).not.toContain('dc:creator');
  });

  it('sets the language, the title and the author, and no other metadata', async () => {
    for (const [lang, code] of [['fr', 'fr-FR'], ['en', 'en-US']] as const) {
      const { files } = await open(fullCV(lang));
      expect(files['word/styles.xml']).toContain(`<w:lang w:val="${code}"/>`);
      const core = parse(files['docProps/core.xml']!);
      const fields = [...core.documentElement.children].map((el) => `${el.tagName}=${el.textContent}`);
      const name = lang === 'fr' ? 'Élise Garçon-Œuvray' : 'Morgan O’Neill';
      expect(fields).toEqual([`dc:title=CV – ${name}`, `dc:creator=${name}`, `dc:language=${code}`]);
      expect(parse(files['docProps/app.xml']!).documentElement.children).toHaveLength(0);
      expect(files['docProps/custom.xml'] ?? '').not.toMatch(/<property/);
    }
  });

  it('follows the design: fonts, sizes, colours, margins and paper', async () => {
    const base = fullCV('en', 'merriweather');
    const cv: CV = {
      ...base,
      settings: { ...base.settings, paper: 'LETTER' },
      design: { ...base.design, bodySize: 11, nameSize: 26, headingSize: 13, margin: 40, colors: { name: '#1f3a5f', headings: '#8b1e3f', lines: '#2f6b4f' } },
    };
    const { files } = await open(cv);
    const styles = files['word/styles.xml']!;
    expect(styles).toContain('w:ascii="Georgia"');
    expect(styles).not.toContain('Arial');
    expect(styles).toMatch(/w:styleId="Title".*?<w:color w:val="1f3a5f"\/><w:sz w:val="52"\/>/);
    expect(styles).toMatch(/w:styleId="Heading1".*?<w:bottom w:val="single" w:color="2f6b4f".*?<w:color w:val="8b1e3f"\/><w:sz w:val="26"\/>/);
    expect(styles).toMatch(/<w:rPrDefault><w:rPr>.*?<w:sz w:val="22"\/>/);
    const doc = files['word/document.xml']!;
    expect(doc).toContain('<w:pgSz w:w="12240" w:h="15840" w:orient="portrait"/>');
    expect(doc).toMatch(/<w:pgMar w:top="660" w:right="800" w:bottom="740" w:left="800"/);
    expect((await open(fullCV('fr'))).files['word/document.xml']).toContain('<w:pgSz w:w="11906" w:h="16838" w:orient="portrait"/>');
    expect(wordFont('plex-sans')).toBe('Arial');
    expect(wordFont('lora')).toBe('Georgia');
  });

  it('puts the photo top right, round or square, with alt text, without changing the reading order', async () => {
    const base = fullCV('fr');
    for (const shape of ['round', 'square'] as const) {
      const { files, paragraphs } = await open({ ...base, photo: { data: photoData(), shape } });
      const doc = files['word/document.xml']!;
      expect(Object.keys(files).filter((f) => f.startsWith('word/media/'))).toHaveLength(1);
      expect(doc).toContain('descr="Photo de Élise Garçon-Œuvray"');
      expect(doc).toContain(shape === 'round' ? '<a:prstGeom prst="ellipse">' : '<a:prstGeom prst="roundRect">');
      expect(doc).not.toContain('prst="rect"');
      // Anchored in the name's paragraph, floating at the right edge of the text area.
      expect(doc.indexOf('<wp:anchor')).toBeGreaterThan(doc.indexOf('Élise Garçon-Œuvray</w:t>'));
      expect(doc.indexOf('<wp:anchor')).toBeLessThan(doc.indexOf('Chargée d’affaires à Saint-Étienne'));
      expect(doc).toMatch(/<wp:positionH relativeFrom="margin"><wp:posOffset>\d+<\/wp:posOffset>/);
      expect(paragraphs.slice(0, 3).map((p) => p.style)).toEqual(['Title', 'Subtitle', 'Contact']);
    }
    const english = await open({ ...fullCV('en'), photo: { data: photoData(), shape: 'round' } });
    expect(english.files['word/document.xml']).toContain('descr="Photo of Morgan O’Neill"');
  });

  it('has no header or footer', async () => {
    const { files } = await open({ ...fullCV('en'), photo: { data: photoData(), shape: 'round' } });
    expect(Object.keys(files).filter((f) => /word\/(header|footer)/.test(f))).toEqual([]);
    expect(files['word/document.xml']).not.toMatch(/<w:tbl>|<w:txbxContent|<v:textbox/);
  });

  it('works for the example CVs', async () => {
    for (const lang of ['fr', 'en'] as const) {
      const { paragraphs } = await open(exampleCV(lang));
      expect(paragraphs.filter((p) => p.style === 'Heading1').length).toBeGreaterThan(3);
    }
  });
});

describe('importing a Word file made by CV Builder', () => {
  for (const lang of ['fr', 'en'] as const) {
    for (const font of ['plex-sans', 'merriweather'] as const) {
      it(`brings back every field (${lang}, ${font})`, async () => {
        const cv = fullCV(lang, font);
        const draft = await importBack(cv);
        expect(draft.unplaced).toEqual([]);
        expectSame(draft.cv, cv);
      });
    }
  }

  it('a long CV with a photo, on US Letter, with a summary in two paragraphs', async () => {
    const base = fullCV('en', 'lora');
    const jobs = Array.from({ length: 7 }, (_, i) => ({
      ...base.experience[1]!,
      id: newId(),
      title: `Analyst number ${i + 1}`,
      employer: `Fictional Company ${i + 1}`,
      description: `Prepared monthly reports for the finance director and presented them at the board meeting every quarter\nReconciled ${i + 2} bank accounts every week`,
    }));
    const cv: CV = {
      ...base,
      summary: `${base.summary}\nOpen to hybrid roles in the North West.`,
      experience: [...base.experience, ...jobs],
      settings: { ...base.settings, paper: 'LETTER' },
      photo: { data: photoData(), shape: 'round' },
    };
    const draft = await importBack(cv);
    expect(draft.unplaced).toEqual([]);
    expectSame(draft.cv, cv);
  });
});
