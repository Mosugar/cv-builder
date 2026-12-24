import { describe, expect, it } from 'vitest';
import { findDate, findPhone, findUrl, headingKind, placeConfidence, splitLanguage, without } from '../../src/import/text';

const d = (text: string) => {
  const m = findDate(text);
  return m && { start: m.start, end: m.end, current: m.current, range: m.range, rest: without(text, m.index, m.length) };
};

describe('dates, in French and English', () => {
  it.each([
    ['Sept. 2019 – Aujourd’hui', { month: '09', year: '2019' }, { month: '', year: '' }, true],
    ['janvier 2019 - février 2021 (2 ans 2 mois)', { month: '01', year: '2019' }, { month: '02', year: '2021' }, false],
    ['March 2021 - Present (3 years 10 months)', { month: '03', year: '2021' }, { month: '', year: '' }, true],
    ['09/2019 - 06/2021', { month: '09', year: '2019' }, { month: '06', year: '2021' }, false],
    ['De mars 2018 à juin 2020', { month: '03', year: '2018' }, { month: '06', year: '2020' }, false],
    ['Depuis 2022', { month: '', year: '2022' }, { month: '', year: '' }, true],
    ['2014 – 2016', { month: '', year: '2014' }, { month: '', year: '2016' }, false],
    ['Dec 2020 to Feb 2021', { month: '12', year: '2020' }, { month: '02', year: '2021' }, false],
    ['août 2017 – déc. 2018', { month: '08', year: '2017' }, { month: '12', year: '2018' }, false],
  ])('%s', (text, start, end, current) => {
    expect(d(text)).toMatchObject({ start, end, current, range: true, rest: '' });
  });

  it('keeps the rest of the line and leaves words that only look like months alone', () => {
    expect(d('Master, Management · (2014 - 2016)')?.rest).toBe('Master, Management');
    expect(d('Responsable logistique\tSept. 2019 – Aujourd’hui')?.rest).toBe('Responsable logistique');
    expect(findDate('Marketing manager in Mayenne')).toBeNull();
    expect(d('Mapped 2,000 bike stations')).toBeNull();
  });
});

describe('contact details', () => {
  it('finds phone numbers, not dates or amounts', () => {
    expect(findPhone('Tél. : 06 12 34 56 78')?.[0]).toBe('06 12 34 56 78');
    expect(findPhone('+44 7700 900456')?.[0]).toBe('+44 7700 900456');
    expect(findPhone('+1 (555) 014-2398')?.[0]).toBe('+1 (555) 014-2398');
    expect(findPhone('2019 2020 2021')).toBeNull();
    expect(findPhone('12 000 m²')).toBeNull();
  });

  it('finds web addresses, not file names or technologies', () => {
    expect(findUrl('github.com/ana')?.[0]).toBe('github.com/ana');
    expect(findUrl('https://ana.dev/blog')?.[0]).toBe('https://ana.dev/blog');
    expect(findUrl('www.linkedin.com/in/ana (LinkedIn)')?.[0]).toBe('www.linkedin.com/in/ana');
    expect(findUrl('Node.js and ASP.NET')).toBeNull();
    expect(findUrl('ana@example.com')).toBeNull();
  });

  it('recognises places', () => {
    expect(placeConfidence('Lyon, France')).toBe('sure');
    expect(placeConfidence('44000 Nantes')).toBe('sure');
    expect(placeConfidence('Austin, TX')).toBe('maybe');
    expect(placeConfidence('Product Designer')).toBeNull();
    // Regions, with or without accents and hyphens.
    for (const region of ['Île-de-France', 'Ile de France', 'ile-de-france', 'Paris, Île-de-France', 'Lyon, Auvergne Rhone Alpes']) {
      expect(placeConfidence(region), region).toBe('sure');
    }
  });
});

describe('headings and languages', () => {
  it('knows section headings in both languages, whatever their case', () => {
    expect(headingKind('EXPÉRIENCES PROFESSIONNELLES')).toBe('experience');
    expect(headingKind('Work experience:')).toBe('experience');
    expect(headingKind('Centres d’intérêt')).toBe('custom');
    expect(headingKind('Top Skills')).toBe('skills');
    expect(headingKind('Expérience de 5 ans en logistique et en transport routier')).toBeNull();
  });

  it('splits a language from its level, and keeps unknown levels in the name', () => {
    expect(splitLanguage('Anglais : courant')).toEqual({ name: 'Anglais', level: 'fluent', guessed: false });
    expect(splitLanguage('English – Native')).toEqual({ name: 'English', level: 'native', guessed: false });
    expect(splitLanguage('French (Professional Working)')).toEqual({ name: 'French', level: 'advanced', guessed: true });
    expect(splitLanguage('Anglais (B2)')).toEqual({ name: 'Anglais (B2)', level: '', guessed: false });
  });
});
