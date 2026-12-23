import { describe, expect, it } from 'vitest';
import { glyphChecks, runChecks } from '../../src/cv/checks';
import { emptyCV, newId } from '../../src/cv/defaults';
import { FONTS } from '../../src/cv/design';
import { glyphSample, missingGlyphs, pdfFields } from '../../src/cv/glyphs';
import type { CV } from '../../src/cv/types';

// Everything a French or English CV commonly uses: accents, ligature letters, currency,
// typographic quotes and apostrophes, dashes, bullets, non-breaking and narrow spaces.
const FRENCH =
  'àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ € £ $ « » “ ” ‘ ’ ‹ › „ – — ‐ ‑ … • · ° № ² ³ ½ © ® ™ % & @ # / \\ | ~ ^ _ ' +
  'l’été : 12 000 €\nDébut\tfin';

describe('characters the PDF cannot draw', () => {
  it.each(FONTS.map((f) => f.id))('never warns about French accents, €, œ, quotes or dashes (%s)', (font) => {
    expect(missingGlyphs(FRENCH, font)).toEqual([]);
  });

  it.each(FONTS.map((f) => f.id))('finds Arabic, CJK and emoji, but accepts Greek and Cyrillic (%s)', (font) => {
    expect(missingGlyphs('Mohamed محمد Sekkar', font)).toEqual(['م', 'ح', 'د']);
    expect(missingGlyphs('東京 🙂', font)).toEqual(['東', '京', '🙂']);
    expect(missingGlyphs('Ελένη Иванова', font)).toEqual([]);
    // Invisible characters (zero-width joiners, direction marks) need no glyph.
    expect(missingGlyphs('a‍b‏c­', font)).toEqual([]);
  });

  it('shortens long lists', () => {
    expect(glyphSample([...'abcdefgh'])).toBe('a b c d e f …');
  });

  it('covers every field that goes in the PDF', () => {
    const cv = filledWith('ع');
    const fields = pdfFields(cv);
    expect(fields.every((f) => f.text === 'ع' || f.text === '')).toBe(true);
    // One warning per filled field, each pointing to a step and, for entries, the entry.
    const checks = glyphChecks(cv);
    expect(checks).toHaveLength(fields.filter((f) => f.text).length);
    expect(checks.length).toBeGreaterThanOrEqual(30);
    expect(checks.every((c) => c.id === 'missingGlyphs' && c.severity === 'warning' && c.chars === 'ع')).toBe(true);
    expect(checks.find((c) => c.section === 'experience')).toMatchObject({ step: 'experience', field: 'title' });
    expect(checks.find((c) => c.section === 'links' && c.field === 'label')).toBeTruthy();
    expect(checks.find((c) => c.step === 'sections' && !c.section)).toMatchObject({ field: undefined });
  });

  it('is part of the review, and skips hidden sections', () => {
    const cv = emptyCV();
    cv.contact.fullName = 'Ana';
    cv.summary = 'مرحبا';
    expect(runChecks(cv, 1).find((c) => c.id === 'missingGlyphs')).toMatchObject({ step: 'summary', field: 'summary', chars: 'م ر ح ب ا' });
    cv.layout.hidden = ['summary'];
    expect(runChecks(cv, 1).some((c) => c.id === 'missingGlyphs')).toBe(false);
  });
});

function filledWith(text: string): CV {
  const cv = emptyCV();
  const d = { year: '2020', month: '' };
  cv.contact = { fullName: text, headline: text, email: text, phone: text, location: text };
  cv.links = [{ id: newId(), kind: 'custom', label: text, url: text }];
  cv.summary = text;
  cv.experience = [{ id: newId(), title: text, employer: text, city: text, description: text, start: d, end: d, current: false }];
  cv.projects = [{ id: newId(), name: text, role: text, url: text, technologies: text, description: text, start: d, end: d, current: false }];
  cv.education = [{ id: newId(), degree: text, school: text, city: text, description: text, start: d, end: d, current: false }];
  cv.courses = [{ id: newId(), name: text, institution: text, description: text, date: d }];
  cv.skills = [{ id: newId(), name: text }];
  cv.languages = [{ id: newId(), name: text, level: '' }];
  cv.customSections = [{ id: 's1', title: text }];
  cv.custom = [{ id: newId(), sectionId: 's1', title: text, subtitle: text, description: text, start: d, end: d, current: false }];
  return cv;
}
