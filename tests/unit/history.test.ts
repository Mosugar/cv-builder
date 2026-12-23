import { describe, expect, it } from 'vitest';
import { emptyCV } from '../../src/cv/defaults';
import { initialState, reducer, type Action, type State } from '../../src/cv/store';

const run = (actions: Action[], from: State = initialState(emptyCV())) => actions.reduce(reducer, from);

describe('undo / redo history', () => {
  it('groups fast typing in one field into a single step', () => {
    const s = run([
      { type: 'contact', field: 'fullName', value: 'A', at: 1000 },
      { type: 'contact', field: 'fullName', value: 'An', at: 1200 },
      { type: 'contact', field: 'fullName', value: 'Ana', at: 1400 },
    ]);
    expect(s.past).toHaveLength(1);
    const undone = reducer(s, { type: 'undo' });
    expect(undone.cv.contact.fullName).toBe('');
  });

  it('starts a new step after a pause or in another field', () => {
    const s = run([
      { type: 'contact', field: 'fullName', value: 'Ana', at: 1000 },
      { type: 'contact', field: 'fullName', value: 'Ana B', at: 5000 },
      { type: 'contact', field: 'email', value: 'a@b.co', at: 5100 },
    ]);
    expect(s.past).toHaveLength(3);
  });

  it('undoes and redoes several steps in order', () => {
    let s = run([
      { type: 'add', section: 'skills', id: 'a', at: 1 },
      { type: 'update', section: 'skills', id: 'a', patch: { name: 'SQL' }, at: 2 },
      { type: 'remove', section: 'skills', id: 'a', at: 3 },
    ]);
    expect(s.cv.skills).toHaveLength(0);
    s = reducer(s, { type: 'undo' });
    expect(s.cv.skills[0]?.name).toBe('SQL');
    s = reducer(s, { type: 'undo' });
    expect(s.cv.skills[0]?.name).toBe('');
    s = reducer(s, { type: 'undo' });
    expect(s.cv.skills).toHaveLength(0);
    expect(reducer(s, { type: 'undo' })).toBe(s);
    s = reducer(reducer(s, { type: 'redo' }), { type: 'redo' });
    expect(s.cv.skills[0]?.name).toBe('SQL');
    s = reducer(s, { type: 'redo' });
    expect(s.cv.skills).toHaveLength(0);
  });

  it('a new change clears the redo list', () => {
    let s = run([{ type: 'summary', value: 'One', at: 1 }]);
    s = reducer(s, { type: 'undo' });
    s = reducer(s, { type: 'summary', value: 'Two', at: 5000 });
    expect(s.future).toHaveLength(0);
  });

  it('does not record automatic changes', () => {
    const s = run([{ type: 'settings', patch: { cvLanguage: 'fr' }, transient: true }]);
    expect(s.past).toHaveLength(0);
    expect(s.cv.settings.cvLanguage).toBe('fr');
  });

  it('keeps at most 100 steps', () => {
    const actions: Action[] = Array.from({ length: 150 }, (_, i) => ({ type: 'summary', value: String(i), at: i * 5000 }));
    expect(run(actions).past).toHaveLength(100);
  });
});
