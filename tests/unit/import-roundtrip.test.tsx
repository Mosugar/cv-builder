// @vitest-environment node
/// <reference types="node" />
// A CV exported by the app, in every font and both languages, must come back complete when it
// is imported: every field in its place, nothing left over.
import { renderToBuffer } from '@react-pdf/renderer';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { newId } from '../../src/cv/defaults';
import { FONTS } from '../../src/cv/design';
import type { CV } from '../../src/cv/types';
import { PDF_OPTIONS, extractPdf } from '../../src/import/pdf';
import { sortLines } from '../../src/import/sort';
import { CvDocument } from '../../src/pdf/CvDocument';
import { expectSame, fullCV } from './full-cv';
import { photoData, registerTestFonts } from './import-fixtures';

beforeAll(registerTestFonts);

async function importPdf(buffer: Buffer) {
  const task = getDocument({ data: new Uint8Array(buffer), ...PDF_OPTIONS });
  const extracted = await extractPdf(await task.promise);
  await task.destroy();
  return { extracted, draft: sortLines(extracted.lines) };
}

describe('importing a PDF made by CV Builder', () => {
  for (const lang of ['fr', 'en'] as const) {
    for (const font of FONTS.map((f) => f.id)) {
      it(`brings back every field (${lang}, ${font})`, async () => {
        const cv = fullCV(lang, font);
        const { extracted, draft } = await importPdf(await renderToBuffer(<CvDocument cv={cv} />));
        expect(extracted.columnPages).toEqual([]);
        expect(draft.unplaced).toEqual([]);
        expectSame(draft.cv, cv);
      });
    }
  }
});

describe('importing harder CV Builder PDFs', () => {
  it('a two-page CV with a photo, on US Letter, with a summary in two paragraphs', async () => {
    const base = fullCV('en', 'merriweather');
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
    const { draft } = await importPdf(await renderToBuffer(<CvDocument cv={cv} />));
    expect(draft.unplaced).toEqual([]);
    expectSame(draft.cv, cv);
  });
});
