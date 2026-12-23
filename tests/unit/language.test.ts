import { describe, expect, it } from 'vitest';
import { emptyCV, followInterfaceLanguage } from '../../src/cv/defaults';
import { exampleCV } from '../../src/cv/example';
import { initialState, reducer } from '../../src/cv/store';
import { loadCV } from '../../src/cv/storage';
import { parseCVFile } from '../../src/cv/schema';

describe('CV language', () => {
  it('a brand new CV uses the interface language', () => {
    localStorage.clear();
    expect(loadCV('new-1', 'fr').settings.cvLanguage).toBe('fr');
    expect(loadCV('new-2', 'en').settings.cvLanguage).toBe('en');
  });

  it('an empty CV follows the interface language until the user picks one', () => {
    const cv = emptyCV();
    expect(followInterfaceLanguage(cv, 'fr')?.settings.cvLanguage).toBe('fr');
    const chosen = reducer(initialState(cv), {
      type: 'settings',
      patch: { cvLanguage: 'en', cvLanguageChosen: true },
    }).cv;
    expect(followInterfaceLanguage(chosen, 'fr')).toBeNull();
  });

  it('never changes the language of a CV that has content', () => {
    const cv = { ...emptyCV(), contact: { ...emptyCV().contact, fullName: 'Ana' } };
    expect(followInterfaceLanguage(cv, 'fr')).toBeNull();
  });

  it('old saved files without the new flag still load', () => {
    const r = parseCVFile({ schemaVersion: 1, cv: { settings: { cvLanguage: 'fr', paper: 'A4' } } });
    expect(r.ok && r.cv.settings.cvLanguageChosen).toBe(false);
  });

  it('the French example is written in French, with French levels', () => {
    const fr = exampleCV('fr');
    expect(fr.settings.cvLanguage).toBe('fr');
    expect(fr.summary).toMatch(/expérience/);
    expect(fr.languages.map((l) => l.name)).toContain('Français');
  });
});
