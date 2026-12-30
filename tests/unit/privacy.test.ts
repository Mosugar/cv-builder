import { describe, expect, it } from 'vitest';
import { PRIVACY } from '../../src/site/privacy';

/** Every piece of text on the page. */
const texts = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(texts) : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];

describe('the privacy page', () => {
  it.each(['en', 'fr'] as const)('has nothing left to fill in (%s)', (lang) => {
    const all = texts(PRIVACY[lang]);
    for (const text of all) expect(text).not.toMatch(/TO FILL|À COMPLÉTER|A COMPLETER|\[|\]/i);
    expect(all.join(' ')).toContain('contact@mohamedsekkar.com');
  });

  it('says the same things in both languages', () => {
    const shape = (lang: 'en' | 'fr') => PRIVACY[lang].sections.map((s) => s.blocks.map((b) => ('p' in b ? 'p' : b.ul.length)));
    expect(shape('fr')).toEqual(shape('en'));
    const links = (lang: 'en' | 'fr') => JSON.stringify(PRIVACY[lang]).match(/https:\/\/[^\s"]+/g);
    expect(links('fr')).toEqual(links('en'));
  });
});
