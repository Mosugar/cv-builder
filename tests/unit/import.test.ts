import { describe, expect, it } from 'vitest';
import { exampleCV } from '../../src/cv/example';
import { parseCVFile, parseCVJson, toCVFile } from '../../src/cv/schema';

describe('JSON import validation', () => {
  it('accepts its own export', () => {
    const cv = exampleCV('fr');
    const result = parseCVJson(JSON.stringify(toCVFile(cv)));
    expect(result).toEqual({ ok: true, cv });
  });

  it('rejects invalid JSON', () => {
    const r = parseCVJson('{"schemaVersion": 1,');
    expect(r.ok).toBe(false);
  });

  it('rejects files that are not CV Builder files', () => {
    expect(parseCVFile({ hello: 'world' }).ok).toBe(false);
    expect(parseCVFile([]).ok).toBe(false);
    expect(parseCVFile(null).ok).toBe(false);
  });

  it('rejects files from a newer schema version', () => {
    const r = parseCVFile({ schemaVersion: 99, cv: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/newer/);
  });

  it('rejects wrong types and impossible values with a readable message', () => {
    const bad = parseCVFile({ schemaVersion: 1, cv: { contact: { fullName: 42 } } });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('contact.fullName');

    const month = parseCVFile({
      schemaVersion: 1,
      cv: { experience: [{ title: 'x', start: { month: '13', year: '2020' } }] },
    });
    expect(month.ok).toBe(false);

    const level = parseCVFile({ schemaVersion: 1, cv: { languages: [{ name: 'x', level: 'god-tier' }] } });
    expect(level.ok).toBe(false);
  });

  it('fills in missing optional fields and ids', () => {
    const r = parseCVFile({ schemaVersion: 1, cv: { contact: { fullName: 'Ana' }, skills: [{ name: 'Excel' }] } });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.cv.contact.email).toBe('');
      expect(r.cv.skills[0]!.id).toMatch(/\w+/);
      expect(r.cv.settings).toEqual({ cvLanguage: 'en', paper: 'A4', cvLanguageChosen: false });
      expect(r.cv.experience).toEqual([]);
    }
  });

  it('rejects oversized content', () => {
    const r = parseCVFile({ schemaVersion: 1, cv: { summary: 'a'.repeat(6000) } });
    expect(r.ok).toBe(false);
  });

  it('ignores unknown keys instead of keeping them', () => {
    const r = parseCVFile({ schemaVersion: 1, cv: { contact: { fullName: 'A', evil: '<script>' } } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.cv.contact).not.toHaveProperty('evil');
  });
});
