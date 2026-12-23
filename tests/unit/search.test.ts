import { describe, expect, it } from 'vitest';
import { newEntry } from '../../src/cv/defaults';
import { searchLanguages } from '../../src/cv/languageNames';
import { browsePlaces, searchPlaces } from '../../src/cv/places';
import { fold, matchRank } from '../../src/cv/search';

describe('search', () => {
  it('ignores accents, case and ligatures', () => {
    expect(fold('FÈS')).toBe('fes');
    expect(fold('Œuvre')).toBe('oeuvre');
    expect(matchRank('Saint-Étienne', 'etie')).toBe(2);
    expect(matchRank('Saint-Étienne', 'SAINT-ET')).toBe(1);
    expect(matchRank('Fès', 'fes')).toBe(0);
    expect(matchRank('Lyon', 'zz')).toBe(-1);
  });
});

describe('languages', () => {
  it('searches in French and English and answers in the CV language', () => {
    expect(searchLanguages('angl', 'fr')[0]?.value).toBe('Anglais');
    expect(searchLanguages('angl', 'en')[0]?.value).toBe('English');
    expect(searchLanguages('ENGLISH', 'fr')[0]?.value).toBe('Anglais');
    expect(searchLanguages('arabe', 'en').map((s) => s.value)).toEqual(expect.arrayContaining(['Arabic', 'Moroccan Arabic']));
    expect(searchLanguages('espa', 'fr')[0]).toEqual({ value: 'Espagnol', detail: 'Spanish' });
  });

  it('a new language starts without a level, never "Native"', () => {
    expect(newEntry('languages').level).toBe('');
  });
});

describe('places', () => {
  it('suggests France and Morocco first, before anything is typed', async () => {
    const list = await browsePlaces({ lang: 'fr', withCountry: true });
    expect(list.slice(0, 2).map((s) => s.value)).toEqual(['France', 'Maroc']);
    expect(list.map((s) => s.value)).toEqual(expect.arrayContaining(['Paris, France', 'Casablanca, Maroc']));
  });

  it('finds cities and regions without accents, in the CV language', async () => {
    expect((await searchPlaces('fes', { lang: 'fr', withCountry: true }))[0]?.value).toBe('Fès, Maroc');
    expect((await searchPlaces('saint-eti', { lang: 'fr', withCountry: true }))[0]?.value).toBe('Saint-Étienne, France');
    expect((await searchPlaces('bretagne', { lang: 'fr', withCountry: true }))[0]?.value).toBe('Bretagne, France');
    expect((await searchPlaces('marrakech', { lang: 'en', withCountry: false }))[0]).toMatchObject({ value: 'Marrakesh' });
  });

  it('loads another country once its name is typed', async () => {
    const list = await searchPlaces('Gand, Belg', { lang: 'fr', withCountry: true });
    expect(list[0]?.value).toBe('Gand, Belgique');
    expect((await searchPlaces('bruxelles', { lang: 'fr', withCountry: true }))[0]?.value).toBe('Bruxelles, Belgique');
  });
});
