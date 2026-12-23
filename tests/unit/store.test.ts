import { describe, expect, it } from 'vitest';
import { emptyCV, hasContent } from '../../src/cv/defaults';
import { exampleCV } from '../../src/cv/example';
import { initialState, reducer, type State } from '../../src/cv/store';
import { STORAGE_KEY, loadCV, saveCV } from '../../src/cv/storage';
import { runChecks } from '../../src/cv/checks';

const start = (): State => initialState(emptyCV());

describe('reducer', () => {
  it('updates contact fields and settings', () => {
    let s = reducer(start(), { type: 'contact', field: 'fullName', value: 'Zoé Œuvray' });
    s = reducer(s, { type: 'settings', patch: { paper: 'LETTER' } });
    expect(s.cv.contact.fullName).toBe('Zoé Œuvray');
    expect(s.cv.settings).toEqual({ cvLanguage: 'en', paper: 'LETTER', cvLanguageChosen: false });
  });

  it('adds, updates, reorders and deletes entries with undo', () => {
    let s = reducer(start(), { type: 'add', section: 'skills', id: 'a' });
    s = reducer(s, { type: 'add', section: 'skills', id: 'b' });
    s = reducer(s, { type: 'add', section: 'skills', id: 'c' });
    s = reducer(s, { type: 'update', section: 'skills', id: 'b', patch: { name: 'SQL' } });
    s = reducer(s, { type: 'move', section: 'skills', id: 'c', offset: -1 });
    expect(s.cv.skills.map((x) => x.id)).toEqual(['a', 'c', 'b']);
    // Moving past the ends does nothing.
    expect(reducer(s, { type: 'move', section: 'skills', id: 'a', offset: -1 })).toBe(s);

    s = reducer(s, { type: 'remove', section: 'skills', id: 'c' });
    expect(s.cv.skills.map((x) => x.id)).toEqual(['a', 'b']);
    expect(s.lastDeleted?.index).toBe(1);

    s = reducer(s, { type: 'undo' });
    expect(s.cv.skills.map((x) => x.id)).toEqual(['a', 'c', 'b']);
    expect(s.lastDeleted).toBeNull();
    expect(s.cv.skills[2]!.name).toBe('SQL');
  });

  it('new experience entries start empty, with no fake dates', () => {
    const s = reducer(start(), { type: 'add', section: 'experience' });
    const e = s.cv.experience[0]!;
    expect(e.start).toEqual({ month: '', year: '' });
    expect(e.current).toBe(false);
    expect(hasContent(s.cv)).toBe(false);
  });

  it('clear keeps settings but removes all content', () => {
    let s = reducer(start(), { type: 'replace', cv: exampleCV('fr') });
    expect(hasContent(s.cv)).toBe(true);
    s = reducer(s, { type: 'clear' });
    expect(hasContent(s.cv)).toBe(false);
    expect(s.cv.example).toBeNull();
    expect(s.cv.settings.cvLanguage).toBe('fr');
  });
});

describe('storage', () => {
  it('round-trips the CV through localStorage with a schema version', () => {
    localStorage.clear();
    const cv = exampleCV('en');
    expect(saveCV(cv)).toBe(true);
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(raw.schemaVersion).toBe(1);
    expect(loadCV()).toEqual(cv);
  });

  it('returns an empty CV and keeps a backup when stored data is unreadable', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(hasContent(loadCV())).toBe(false);
    expect(localStorage.getItem('cv-builder:unreadable-backup')).toBe('{not json');
  });
});

describe('review checks', () => {
  it('reports missing contact details, dates and descriptions', () => {
    let s = reducer(start(), { type: 'add', section: 'experience', id: 'x' });
    s = reducer(s, { type: 'update', section: 'experience', id: 'x', patch: { title: 'Nurse' } });
    const ids = runChecks(s.cv, 1).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['noName', 'noEmail', 'missingStart', 'missingEnd', 'emptyDescription']));
    expect(ids).not.toContain('tooLong');
  });

  it('flags CVs longer than two pages and end dates before start dates', () => {
    let s = reducer(start(), { type: 'add', section: 'education', id: 'e' });
    s = reducer(s, {
      type: 'update',
      section: 'education',
      id: 'e',
      patch: { degree: 'BA', start: { year: '2020', month: '' }, end: { year: '2018', month: '' } },
    });
    const ids = runChecks(s.cv, 3).map((c) => c.id);
    expect(ids).toContain('tooLong');
    expect(ids).toContain('endBeforeStart');
  });

  it('finds no warnings in the example CV', () => {
    expect(runChecks(exampleCV('en'), 1).filter((c) => c.severity === 'warning')).toEqual([]);
    expect(runChecks(exampleCV('fr'), 1).filter((c) => c.severity === 'warning')).toEqual([]);
  });
});

describe('empty entries in the review', () => {
  it('one empty entry gives one clear warning, not four', () => {
    const s = reducer(start(), { type: 'add', section: 'experience', id: 'empty' });
    const about = runChecks(s.cv, 1).filter((c) => c.entryId === 'empty');
    expect(about.map((c) => c.id)).toEqual(['emptyEntry']);
  });

  it('names untitled entries by their position and points to the field', () => {
    let s = reducer(start(), { type: 'add', section: 'experience', id: 'a' });
    s = reducer(s, { type: 'update', section: 'experience', id: 'a', patch: { employer: 'Acme' } });
    s = reducer(s, { type: 'add', section: 'experience', id: 'b' });
    s = reducer(s, { type: 'update', section: 'experience', id: 'b', patch: { city: 'Lyon' } });
    const untitled = runChecks(s.cv, 1).find((c) => c.id === 'untitled' && c.entryId === 'b');
    expect(untitled?.subject).toBe('#2');
    expect(untitled?.field).toBe('title');
  });
});
