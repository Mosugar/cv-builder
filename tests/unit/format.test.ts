import { describe, expect, it } from 'vitest';
import { compareDates, formatDate, formatLanguage, formatRange, joinParts, toBullets } from '../../src/cv/format';

const d = (year: string, month = '') => ({ year, month });

describe('formatDate', () => {
  it('formats month and year in English and French', () => {
    expect(formatDate(d('2021', '03'), 'en')).toBe('Mar 2021');
    expect(formatDate(d('2021', '02'), 'fr')).toBe('févr. 2021');
    expect(formatDate(d('2020', '12'), 'fr')).toBe('déc. 2020');
  });
  it('shows the year alone when there is no month', () => {
    expect(formatDate(d('2019'), 'en')).toBe('2019');
  });
  it('shows nothing for a month without a year or an invalid year', () => {
    expect(formatDate(d('', '05'), 'en')).toBe('');
    expect(formatDate(d('20'), 'en')).toBe('');
  });
});

describe('formatRange', () => {
  const range = (start: ReturnType<typeof d>, end: ReturnType<typeof d>, current = false) => ({ start, end, current });
  it('joins start and end with an en dash', () => {
    expect(formatRange(range(d('2018', '09'), d('2021', '02')), 'en')).toBe('Sep 2018 – Feb 2021');
  });
  it('uses Present / Aujourd’hui for current entries and ignores the end date', () => {
    expect(formatRange(range(d('2021', '03'), d('1999'), true), 'en')).toBe('Mar 2021 – Present');
    expect(formatRange(range(d('2021', '03'), d(''), true), 'fr')).toBe('mars 2021 – Aujourd’hui');
  });
  it('skips missing parts and never prints placeholders', () => {
    expect(formatRange(range(d(''), d('2020')), 'en')).toBe('2020');
    expect(formatRange(range(d('2020'), d('', '04')), 'en')).toBe('2020');
    expect(formatRange(range(d(''), d('')), 'en')).toBe('');
    expect(formatRange(range(d('2020', '01'), d('2020', '01')), 'en')).toBe('Jan 2020');
  });
});

describe('text helpers', () => {
  it('turns lines into bullets, dropping empty lines and typed bullet marks', () => {
    expect(toBullets('• Led a team\n\n- Cut costs\n-30% waste\n  * Wrote docs  ')).toEqual([
      'Led a team',
      'Cut costs',
      '-30% waste',
      'Wrote docs',
    ]);
  });
  it('keeps the user’s case untouched', () => {
    expect(toBullets('iOS and macOS')).toEqual(['iOS and macOS']);
  });
  it('joins only non-empty parts', () => {
    expect(joinParts(['Acme', '  ', 'Lyon'], ', ')).toBe('Acme, Lyon');
    expect(joinParts(['', undefined], ', ')).toBe('');
  });
  it('formats languages with a localised level', () => {
    expect(formatLanguage('Anglais', 'advanced', 'fr')).toBe('Anglais – Avancé');
    expect(formatLanguage('German', '', 'en')).toBe('German');
  });
  it('compares partial dates', () => {
    expect(compareDates(d('2020', '05'), d('2020', '03'))).toBeGreaterThan(0);
    expect(compareDates(d('2019'), d('2020'))).toBeLessThan(0);
    expect(compareDates(d(''), d('2020'))).toBeNull();
  });
});
