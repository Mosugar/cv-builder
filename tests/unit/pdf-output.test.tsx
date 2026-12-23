// @vitest-environment node
/// <reference types="node" />
// Renders real CV PDFs with every font, with and without a photo, and reads them back with two
// independent parsers: pdf.js (Mozilla) and MuPDF (Artifex).
import { join } from 'node:path';
import { renderToBuffer } from '@react-pdf/renderer';
import * as mupdf from 'mupdf';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultDesign, emptyCV, newId } from '../../src/cv/defaults';
import { FONTS } from '../../src/cv/design';
import { missingGlyphs } from '../../src/cv/glyphs';
import type { CV, FontId } from '../../src/cv/types';
import { CvDocument } from '../../src/pdf/CvDocument';
import { FONT_FILES } from '../../src/pdf/fontFiles';
import { registerFonts } from '../../src/pdf/fonts';

// Vite gives "/node_modules/…" URLs; in Node the files are read from the project folder.
const abs = (p: string) => join(process.cwd(), p);
beforeAll(() => {
  registerFonts(
    Object.fromEntries(
      Object.entries(FONT_FILES).map(([id, f]) => [
        id,
        { regular: abs(f.regular), bold: abs(f.bold), ext: f.ext && { regular: abs(f.ext.regular), bold: abs(f.ext.bold) } },
      ]),
    ) as typeof FONT_FILES,
  );
});

/** A small JPEG made with MuPDF, so the test needs no image file. */
function photoData(): string {
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 64, 64], false);
  pix.clear(200);
  return `data:image/jpeg;base64,${Buffer.from(pix.asJPEG(80, false)).toString('base64')}`;
}

const d = (year: string, month = '') => ({ year, month });

function sampleCV(font: FontId, photo: boolean): CV {
  const cv = emptyCV({ cvLanguage: 'fr', paper: 'A4', cvLanguageChosen: true });
  return {
    ...cv,
    design: { ...defaultDesign(), font },
    photo: photo ? { data: photoData(), shape: 'round' } : null,
    contact: {
      fullName: 'Élise Garçon-Œuvray',
      headline: 'Ingénieure efficace à Saint-Étienne',
      email: 'elise@example.com',
      phone: '+33 6 12 34 56 78',
      location: 'Saint-Étienne, France',
    },
    links: [
      { id: newId(), kind: 'linkedin', label: '', url: 'https://www.linkedin.com/in/elise-garcon/' },
      { id: newId(), kind: 'custom', label: 'Behance', url: 'behance.net/elise' },
      { id: newId(), kind: 'custom', label: 'Piège', url: 'javascript:alert(1)' },
    ],
    summary: 'Officielle, fluide et efficace : je suis affiliée au réseau « Café-Œuvre ».',
    experience: [
      {
        id: newId(),
        title: 'Chargée d’affaires',
        employer: 'Office fictif',
        city: 'Lyon',
        start: d('2021', '03'),
        end: d(''),
        current: true,
        description: 'Flux financiers suivis chaque semaine\nOffre réfléchie, déjà signée',
      },
    ],
    projects: [
      {
        id: newId(),
        name: 'Fiche efficace',
        role: 'Conception',
        url: 'github.com/elise/fiche',
        technologies: 'TypeScript, React',
        start: d('2023'),
        end: d('2024'),
        current: false,
        description: 'Affichage fluide des fichiers',
      },
    ],
    education: [
      { id: newId(), degree: 'Master Finance', school: 'Université fictive', city: 'Grenoble', start: d('2016'), end: d('2018'), current: false, description: '' },
    ],
    skills: [{ id: newId(), name: 'Office' }, { id: newId(), name: 'Gestion des flux' }],
    languages: [{ id: newId(), name: 'Français', level: 'native' }],
  };
}

const ORDER = [
  'Élise Garçon-Œuvray',
  'Ingénieure efficace à Saint-Étienne',
  'elise@example.com',
  'Profil',
  'Officielle, fluide et efficace',
  'Expérience professionnelle',
  'Chargée d’affaires',
  'Office fictif, Lyon',
  'mars 2021 – Aujourd’hui',
  'Flux financiers suivis chaque semaine',
  'Projets',
  'Fiche efficace',
  'Conception · github.com/elise/fiche',
  'Technologies : TypeScript, React',
  'Formation',
  'Master Finance',
  'Compétences',
  'Office · Gestion des flux',
  'Langues',
  'Français – Langue maternelle',
];

const LINKS = [
  'mailto:elise@example.com',
  'tel:+33612345678',
  'https://www.linkedin.com/in/elise-garcon/',
  'https://behance.net/elise',
  'https://github.com/elise/fiche',
];

interface Parsed {
  pdfjsText: string;
  pdfjsGlyphs: string[];
  pdfjsLinks: string[];
  images: number;
  mupdfText: string;
  mupdfChars: Array<{ c: string; x: number; y: number; right: number }>;
  mupdfLinks: string[];
  pageWidth: number;
}

async function parse(buffer: Buffer): Promise<Parsed> {
  const data = new Uint8Array(buffer);
  const task = getDocument({ data: data.slice() });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const text = await page.getTextContent();
  const ops = await page.getOperatorList();
  const glyphs: string[] = [];
  let images = 0;
  ops.fnArray.forEach((fn, i) => {
    if (fn === OPS.showText) {
      for (const g of ops.argsArray[i][0] as Array<{ unicode?: string } | number>) {
        if (typeof g === 'object' && g && g.unicode && g.unicode !== ' ') glyphs.push(g.unicode);
      }
    }
    if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) images += 1;
  });
  const pdfjsLinks = (await page.getAnnotations()).filter((a) => a.subtype === 'Link').map((a) => a.url as string);
  const pageWidth = page.view[2]!;
  await task.destroy();

  const md = mupdf.Document.openDocument(data, 'application/pdf');
  const mp = md.loadPage(0);
  const chars: Parsed['mupdfChars'] = [];
  mp.toStructuredText('preserve-whitespace').walk({
    onChar(c, origin, _font, _size, quad) {
      chars.push({ c, x: origin[0], y: origin[1], right: Math.max(quad[2], quad[6]) });
    },
  });
  const mupdfText = mp.toStructuredText('preserve-whitespace').asText();
  const mupdfLinks = mp.getLinks().map((l) => l.getURI());
  return {
    pdfjsText: text.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join(''),
    pdfjsGlyphs: glyphs,
    pdfjsLinks,
    images,
    mupdfText,
    mupdfChars: chars,
    mupdfLinks,
    pageWidth,
  };
}

const flat = (s: string) => s.replace(/\s+/g, ' ');

function expectInOrder(text: string, label: string) {
  const t = flat(text);
  let at = -1;
  for (const part of ORDER) {
    const i = t.indexOf(part, at + 1);
    expect(i, `${label}: "${part}" missing or out of order`).toBeGreaterThan(at);
    at = i;
  }
}

describe.each(FONTS.map((f) => f.id))('PDF with %s', (font) => {
  for (const photo of [false, true]) {
    it(`${photo ? 'with' : 'without'} a photo: text, accents, order, links and separate letters`, async () => {
      const cv = sampleCV(font, photo);
      const parsed = await parse(await renderToBuffer(<CvDocument cv={cv} />));

      // Same text, same order, accents intact, in both parsers.
      expectInOrder(parsed.pdfjsText, 'pdf.js');
      expectInOrder(parsed.mupdfText, 'MuPDF');
      for (const word of ['Œuvray', 'Ingénieure', 'à', 'Saint-Étienne', 'déjà', 'réfléchie', '« Café-Œuvre »']) {
        expect(parsed.pdfjsText).toContain(word);
        expect(parsed.mupdfText).toContain(word);
      }

      // Short addresses on the page, full targets behind them; never a javascript: link.
      for (const item of ['linkedin.com/in/elise-garcon', 'Behance: behance.net/elise', 'Piège: javascript:alert(1)']) {
        expect(flat(parsed.mupdfText)).toContain(item);
      }
      expect(parsed.mupdfText).not.toContain('https://');
      expect(parsed.pdfjsLinks.filter(Boolean)).toEqual(LINKS);
      expect(parsed.mupdfLinks).toEqual(LINKS);

      // No ligatures: every glyph stands for exactly one letter (pdf.js), and MuPDF reads
      // "fi", "ff", "ffi" and "fl" as separate characters, each at its own position.
      expect(parsed.pdfjsGlyphs.filter((g) => [...g].length !== 1)).toEqual([]);
      expect(parsed.mupdfChars.filter((ch) => /[ﬀ-ﬆ]/.test(ch.c))).toEqual([]);
      const s = parsed.mupdfChars.map((ch) => ch.c).join('');
      for (const word of ['Officielle', 'efficace', 'affiliée', 'Flux', 'fluide', 'fichiers']) {
        const i = s.indexOf(word);
        expect(i, word).toBeGreaterThanOrEqual(0);
        const xs = parsed.mupdfChars.slice(i, i + word.length).map((ch) => ch.x);
        for (let k = 1; k < xs.length; k++) expect(xs[k]!, `${word}: letter ${k} has its own position`).toBeGreaterThan(xs[k - 1]!);
      }

      // The photo sits top right; the text stays in one column to its left.
      expect(parsed.images).toBe(photo ? 1 : 0);
      if (photo) {
        const photoLeft = parsed.pageWidth - cv.design.margin - 76;
        const header = parsed.mupdfChars.filter((ch) => ch.y < cv.design.margin + 76);
        expect(header.length).toBeGreaterThan(20);
        expect(Math.max(...header.map((ch) => ch.right))).toBeLessThan(photoLeft);
      }
    });
  }
});

// The warning must match the PDF: what it accepts is in the text, what it flags is not.
describe.each(FONTS.map((f) => f.id))('scripts the PDF cannot show, with %s', (font) => {
  it('flags exactly the characters left out of the PDF', async () => {
    const cv = emptyCV({ cvLanguage: 'fr', paper: 'A4', cvLanguageChosen: true });
    const accepted = 'Ελένη Иванова Œuvre « déjà » – 12 €';
    const flagged = 'محمد';
    cv.design = { ...defaultDesign(), font };
    cv.contact.fullName = 'Test';
    cv.summary = `${accepted} ${flagged}`;
    expect(missingGlyphs(accepted, font)).toEqual([]);
    expect(missingGlyphs(flagged, font)).toEqual(['م', 'ح', 'د']);

    const parsed = await parse(await renderToBuffer(<CvDocument cv={cv} />));
    for (const text of [parsed.pdfjsText, parsed.mupdfText]) {
      expect(flat(text)).toContain(accepted);
      for (const ch of flagged) expect(text).not.toContain(ch);
    }
  });
});
