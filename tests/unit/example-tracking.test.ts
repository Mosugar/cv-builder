import { describe, expect, it } from 'vitest';
import { hasContent } from '../../src/cv/defaults';
import { exampleCV } from '../../src/cv/example';
import { exampleLeftovers, hasOwnContent, removeExampleContent } from '../../src/cv/exampleTracking';
import { parseCVFile } from '../../src/cv/schema';
import type { CV } from '../../src/cv/types';

function edited(): CV {
  const cv = exampleCV('en');
  return {
    ...cv,
    contact: { ...cv.contact, fullName: 'Karim Benhaddou', email: 'karim@example.org' },
    experience: cv.experience.map((e, i) => (i === 0 ? { ...e, title: 'Maintenance technician', description: 'Fixed machines' } : e)),
  };
}

describe('example tracking', () => {
  it('a freshly loaded example is all example content, and has no content of the user', () => {
    const cv = exampleCV('fr');
    expect(cv.example).not.toBeNull();
    expect(exampleLeftovers(cv).length).toBeGreaterThan(10);
    expect(hasContent(cv)).toBe(true);
    expect(hasOwnContent(cv)).toBe(false);
  });

  it('fields the user edited are no longer example content', () => {
    const left = exampleLeftovers(edited());
    const keys = left.map((f) => `${f.section ?? 'contact'}.${f.field}`);
    expect(keys).not.toContain('contact.fullName');
    expect(keys).toContain('links.url');
    expect(left.some((f) => f.section === 'experience' && f.field === 'employer')).toBe(true);
    expect(hasOwnContent(edited())).toBe(true);
  });

  it('removing the example keeps everything the user wrote', () => {
    const before = edited();
    const cv = removeExampleContent(before);
    expect(cv.example).toBeNull();
    expect(cv.contact.fullName).toBe('Karim Benhaddou');
    expect(cv.contact.email).toBe('karim@example.org');
    // The untouched example link is removed with the rest.
    expect(cv.links).toHaveLength(0);
    expect(cv.contact.phone).toBe('');
    expect(cv.summary).toBe('');
    // The edited job stays, with only the user's fields.
    expect(cv.experience).toHaveLength(1);
    expect(cv.experience[0]).toMatchObject({ title: 'Maintenance technician', description: 'Fixed machines', employer: '', city: '', current: false });
    expect(cv.experience[0]!.start).toEqual({ month: '', year: '' });
    // Untouched example entries are gone.
    expect(cv.education).toHaveLength(0);
    expect(cv.skills).toHaveLength(0);
    expect(exampleLeftovers(cv)).toEqual([]);
  });

  it('entries the user added next to the example are kept', () => {
    const cv = exampleCV('en');
    cv.skills.push({ id: 'mine', name: 'Forklift licence' });
    expect(removeExampleContent(cv).skills).toEqual([{ id: 'mine', name: 'Forklift licence' }]);
  });

  it('migrates files saved with the old "isExample" flag', () => {
    const old = exampleCV('en');
    const { example: _drop, ...rest } = old;
    void _drop;
    const r = parseCVFile({ schemaVersion: 1, cv: { ...rest, isExample: true } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(exampleLeftovers(r.cv).length).toBeGreaterThan(10);
  });
});
