import { describe, expect, it } from 'vitest';
import { guessLanguage, runChecks } from '../../src/cv/checks';
import { BLACK, defaultDesign, emptyCV, sectionOrder } from '../../src/cv/defaults';
import { LIMITS, PRESETS, contrastRatio, normalizeHex, safeDesign, tighterDesigns } from '../../src/cv/design';
import { displayUrl, isAllowedHref, linkItem, mailtoHref, telHref, webHref } from '../../src/cv/links';
import { parseCVFile } from '../../src/cv/schema';
import { initialState, reducer, type Action, type State } from '../../src/cv/store';
import type { CV } from '../../src/cv/types';

const run = (actions: Action[], cv: CV = emptyCV()): State => actions.reduce(reducer, initialState(cv));

describe('links', () => {
  it('shows a short address and opens the full one', () => {
    expect(displayUrl('https://www.linkedin.com/in/ana/')).toBe('linkedin.com/in/ana');
    expect(displayUrl('http://github.com/ana')).toBe('github.com/ana');
    expect(webHref('linkedin.com/in/ana')).toBe('https://linkedin.com/in/ana');
    expect(webHref('https://www.linkedin.com/in/ana/')).toBe('https://www.linkedin.com/in/ana/');
    expect(webHref('example.com:8080/cv')).toBe('https://example.com:8080/cv');
  });

  it('only allows http, https, mailto and tel', () => {
    for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'ftp://example.com', 'vbscript:x']) {
      expect(webHref(bad), bad).toBeNull();
    }
    expect(webHref('not a url')).toBeNull();
    expect(webHref('localhost')).toBeNull();
    expect(isAllowedHref('mailto:a@b.co')).toBe(true);
    expect(isAllowedHref('tel:+33612345678')).toBe(true);
    expect(isAllowedHref('javascript:alert(1)')).toBe(false);
    expect(linkItem({ id: '1', kind: 'custom', label: 'Site', url: 'javascript:alert(1)' })).toEqual({ text: 'Site: javascript:alert(1)', prefix: 'Site: ', href: null });
  });

  it('makes emails and phone numbers clickable', () => {
    expect(mailtoHref(' ana@example.com ')).toBe('mailto:ana@example.com');
    expect(mailtoHref('ana@')).toBeNull();
    expect(telHref('+33 6 12 34 56 78')).toBe('tel:+33612345678');
    expect(telHref('06.12.34.56.78')).toBe('tel:0612345678');
    expect(telHref('call me')).toBeNull();
  });
});

describe('design', () => {
  it('presets pass 4.5:1 and contrast is computed like WCAG', () => {
    for (const p of PRESETS) expect(contrastRatio(p.color), p.id).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#aaaaaa')).toBeLessThan(4.5);
    expect(PRESETS.filter((p) => ['navy', 'blue', 'steel'].includes(p.id))).toHaveLength(3);
    expect(normalizeHex('1d4')).toBe('#11dd44');
    expect(normalizeHex('zzz')).toBeNull();
  });

  it('keeps every setting within the safe limits', () => {
    const d = safeDesign({ ...defaultDesign(), bodySize: 40, margin: 2, spacing: Number.NaN, colors: { name: 'red', headings: '#123456', lines: BLACK } });
    expect(d.bodySize).toBe(LIMITS.bodySize.max);
    expect(d.margin).toBe(LIMITS.margin.min);
    expect(d.spacing).toBe(1);
    expect(d.colors).toEqual({ name: BLACK, headings: '#123456', lines: BLACK });
  });

  it('"fit to one page" only tightens, and never below the limits', () => {
    const start = { ...defaultDesign(), bodySize: 11, margin: 60 };
    for (const d of tighterDesigns(start)) {
      for (const key of Object.keys(LIMITS) as Array<keyof typeof LIMITS>) {
        expect(d[key]).toBeLessThanOrEqual(start[key]);
        expect(d[key]).toBeGreaterThanOrEqual(LIMITS[key].min);
      }
      expect(d.font).toBe(start.font);
      expect(d.colors).toEqual(start.colors);
    }
  });
});

describe('migration from version 1', () => {
  const v1 = {
    app: 'cv-builder',
    schemaVersion: 1,
    cv: {
      contact: { fullName: 'Ana Lopez', email: 'ana@example.com', linkedin: 'linkedin.com/in/ana', website: 'ana.dev' },
      summary: 'Résumé',
      experience: [{ id: 'j1', title: 'Dev', employer: 'Acme', description: 'Built things' }],
      skills: [{ id: 's1', name: 'Go' }],
      settings: { cvLanguage: 'fr', paper: 'LETTER' },
    },
  };

  it('keeps everything and turns LinkedIn and the website into links', () => {
    const result = parseCVFile(v1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const cv = result.cv;
    expect(cv.contact).toEqual({ fullName: 'Ana Lopez', headline: '', email: 'ana@example.com', phone: '', location: '' });
    expect(cv.links.map((l) => [l.kind, l.url])).toEqual([
      ['linkedin', 'linkedin.com/in/ana'],
      ['portfolio', 'ana.dev'],
    ]);
    expect(cv.summary).toBe('Résumé');
    expect(cv.experience[0]).toMatchObject({ id: 'j1', title: 'Dev', employer: 'Acme', description: 'Built things' });
    expect(cv.settings).toMatchObject({ cvLanguage: 'fr', paper: 'LETTER' });
    expect(cv.design).toEqual(defaultDesign());
    expect(cv.photo).toBeNull();
    expect(sectionOrder(cv)).toEqual(['summary', 'experience', 'projects', 'education', 'skills', 'languages', 'courses']);
  });

  it('repairs out-of-range or unknown values instead of rejecting the file', () => {
    const result = parseCVFile({
      schemaVersion: 2,
      cv: {
        design: { font: 'comic-sans', bodySize: 99, colors: { name: 'javascript:1' } },
        photo: { data: 'data:text/html;base64,AAAA', shape: 'round' },
        custom: [{ id: 'c1', sectionId: 'gone', title: 'Orphan' }],
        layout: { order: ['skills', 'summary'], hidden: ['summary'] },
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cv.design.font).toBe('plex-sans');
    expect(result.cv.design.bodySize).toBe(LIMITS.bodySize.max);
    expect(result.cv.design.colors.name).toBe(BLACK);
    expect(result.cv.photo).toBeNull();
    // An entry whose section is missing gets a section back, so it is not lost.
    expect(result.cv.customSections.map((s) => s.id)).toEqual(['gone']);
    expect(sectionOrder(result.cv).slice(0, 2)).toEqual(['skills', 'summary']);
    expect(sectionOrder(result.cv)).toContain('custom:gone');
  });

  it('refuses files from a newer version', () => {
    expect(parseCVFile({ schemaVersion: 99, cv: {} }).ok).toBe(false);
  });
});

describe('sections and custom sections', () => {
  it('adds, renames, reorders within a section and deletes with undo', () => {
    let s = run([
      { type: 'addSection', id: 'vol', title: 'Bénévolat' },
      { type: 'addSection', id: 'cert', title: 'Certifications' },
      { type: 'add', section: 'custom', id: 'a', init: { sectionId: 'vol' } },
      { type: 'add', section: 'custom', id: 'x', init: { sectionId: 'cert' } },
      { type: 'add', section: 'custom', id: 'b', init: { sectionId: 'vol' } },
      { type: 'move', section: 'custom', id: 'b', offset: -1 },
    ]);
    expect(sectionOrder(s.cv).slice(-2)).toEqual(['custom:vol', 'custom:cert']);
    // "b" moves past "a" in its own section, jumping over the other section's entry.
    expect(s.cv.custom.filter((e) => e.sectionId === 'vol').map((e) => e.id)).toEqual(['b', 'a']);
    s = reducer(s, { type: 'removeSection', id: 'vol' });
    expect(s.cv.custom.map((e) => e.id)).toEqual(['x']);
    expect(sectionOrder(s.cv)).not.toContain('custom:vol');
    s = reducer(s, { type: 'undo' });
    expect(s.cv.custom).toHaveLength(3);
  });

  it('hiding a section keeps its content', () => {
    const s = run([
      { type: 'summary', value: 'Hello' },
      { type: 'layout', patch: { hidden: ['summary'] } },
    ]);
    expect(s.cv.summary).toBe('Hello');
    expect(s.cv.layout.hidden).toEqual(['summary']);
  });

  it('a slider drag is one undo step', () => {
    let s = initialState(emptyCV());
    for (const [i, v] of [10.5, 11, 11.5].entries()) s = reducer(s, { type: 'design', patch: { bodySize: v }, at: 1000 + i * 100 });
    s = reducer(s, { type: 'undo' });
    expect(s.cv.design.bodySize).toBe(10);
  });
});

describe('review checks', () => {
  const ids = (cv: CV) => runChecks(cv, 1).map((c) => c.id);

  it('guesses the language of a text from its short words', () => {
    expect(guessLanguage('I managed the team and built the tools for our clients')).toBe('en');
    expect(guessLanguage('J’ai géré l’équipe et créé les outils pour nos clients dans la région')).toBe('fr');
    expect(guessLanguage('React, TypeScript, SQL')).toBeNull();
  });

  it('warns about English text in a French CV, without changing it', () => {
    const cv = emptyCV({ cvLanguage: 'fr', paper: 'A4', cvLanguageChosen: true });
    cv.summary = 'I am a developer with experience in the design of tools for the web and mobile.';
    const checks = runChecks(cv, 1);
    expect(checks.find((c) => c.id === 'mixedLanguage')).toMatchObject({ step: 'summary', field: 'summary' });
    expect(cv.summary).toContain('I am a developer');
  });

  it('checks courses and custom section entries for text in the other language', () => {
    const cv = emptyCV({ cvLanguage: 'fr', paper: 'A4', cvLanguageChosen: true });
    cv.courses = [
      { id: 'c1', name: 'Web design', institution: 'OpenClassrooms', date: { year: '2024', month: '' }, description: 'I learned the basics of the design of pages for the web and mobile.' },
      { id: 'c2', name: '', institution: '', date: { year: '', month: '' }, description: 'J’ai appris les bases de la conception des pages pour le web.' },
    ];
    cv.customSections = [{ id: 's1', title: 'Bénévolat' }];
    cv.custom = [
      {
        id: 'v1',
        sectionId: 's1',
        title: 'Volunteer',
        subtitle: 'Food bank',
        description: 'I helped with the delivery of food to the families in the town.',
        start: { year: '2023', month: '' },
        end: { year: '2024', month: '' },
        current: false,
      },
    ];
    const mixed = runChecks(cv, 1).filter((c) => c.id === 'mixedLanguage');
    expect(mixed).toEqual([
      expect.objectContaining({ step: 'education', section: 'courses', entryId: 'c1', field: 'description', subject: 'Web design' }),
      expect.objectContaining({ step: 'sections', section: 'custom', entryId: 'v1', field: 'description', subject: 'Volunteer' }),
    ]);
  });

  it('warns about a name without capitals and identical language levels', () => {
    const cv = emptyCV();
    cv.contact.fullName = 'ana lopez';
    cv.languages = [
      { id: 'a', name: 'English', level: 'fluent' },
      { id: 'b', name: 'Spanish', level: 'fluent' },
    ];
    expect(ids(cv)).toEqual(expect.arrayContaining(['nameCase', 'sameLevel']));
    cv.contact.fullName = 'Ana López';
    cv.languages[1]!.level = 'native';
    expect(ids(cv)).not.toContain('nameCase');
    expect(ids(cv)).not.toContain('sameLevel');
  });

  it('notices overlapping jobs, future dates and impossible spans', () => {
    const cv = emptyCV();
    const job = (id: string, start: string, end: string) => ({
      id,
      title: id,
      employer: 'X',
      city: '',
      description: 'Did things',
      start: { year: start, month: '01' },
      end: { year: end, month: '12' },
      current: false,
    });
    const next = String(new Date().getFullYear() + 2);
    cv.experience = [job('A', '2018', '2020'), job('B', '2019', '2021'), job('C', next, next), job('D', '1960', '2020')];
    const checks = runChecks(cv, 1);
    expect(checks.filter((c) => c.id === 'overlap').map((c) => c.subject)).toContain('A / B');
    expect(checks.find((c) => c.id === 'futureDate')?.subject).toBe('C');
    expect(checks.find((c) => c.id === 'longSpan')?.subject).toBe('D');
  });
});
