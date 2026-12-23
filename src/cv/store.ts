import { emptyCV, newEntry } from './defaults';
import type { CV, CVSettings, Contact, ListEntryMap, ListSection } from './types';

export interface DeletedEntry {
  section: ListSection;
  index: number;
  entry: ListEntryMap[ListSection];
}

export interface State {
  cv: CV;
  /** The most recent deletion, kept so it can be undone. */
  lastDeleted: DeletedEntry | null;
}

export type Action =
  | { type: 'contact'; field: keyof Contact; value: string }
  | { type: 'summary'; value: string }
  | { type: 'settings'; patch: Partial<CVSettings> }
  | { type: 'add'; section: ListSection; id?: string }
  | { type: 'update'; section: ListSection; id: string; patch: Partial<ListEntryMap[ListSection]> }
  | { type: 'remove'; section: ListSection; id: string }
  | { type: 'move'; section: ListSection; id: string; offset: -1 | 1 }
  | { type: 'undoRemove' }
  | { type: 'dismissUndo' }
  | { type: 'replace'; cv: CV }
  | { type: 'clear' };

function setList<S extends ListSection>(cv: CV, section: S, list: ListEntryMap[S][]): CV {
  return { ...cv, [section]: list };
}

function getList<S extends ListSection>(cv: CV, section: S): ListEntryMap[S][] {
  return cv[section] as ListEntryMap[S][];
}

export function reducer(state: State, action: Action): State {
  const { cv } = state;
  switch (action.type) {
    case 'contact':
      return { ...state, cv: { ...cv, contact: { ...cv.contact, [action.field]: action.value } } };
    case 'summary':
      return { ...state, cv: { ...cv, summary: action.value } };
    case 'settings':
      return { ...state, cv: { ...cv, settings: { ...cv.settings, ...action.patch } } };
    case 'add': {
      const entry = newEntry(action.section);
      if (action.id) entry.id = action.id;
      return { ...state, cv: setList(cv, action.section, [...getList(cv, action.section), entry]) };
    }
    case 'update': {
      const list = getList(cv, action.section).map((e) => (e.id === action.id ? { ...e, ...action.patch } : e));
      return { ...state, cv: setList(cv, action.section, list) };
    }
    case 'remove': {
      const list = getList(cv, action.section);
      const index = list.findIndex((e) => e.id === action.id);
      if (index === -1) return state;
      const entry = list[index]!;
      return {
        cv: setList(cv, action.section, list.filter((e) => e.id !== action.id)),
        lastDeleted: { section: action.section, index, entry },
      };
    }
    case 'move': {
      const list = [...getList(cv, action.section)];
      const from = list.findIndex((e) => e.id === action.id);
      const to = from + action.offset;
      if (from === -1 || to < 0 || to >= list.length) return state;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item!);
      return { ...state, cv: setList(cv, action.section, list) };
    }
    case 'undoRemove': {
      const del = state.lastDeleted;
      if (!del) return state;
      const list = [...getList(cv, del.section)];
      list.splice(Math.min(del.index, list.length), 0, del.entry);
      return { cv: setList(cv, del.section, list), lastDeleted: null };
    }
    case 'dismissUndo':
      return state.lastDeleted ? { ...state, lastDeleted: null } : state;
    case 'replace':
      return { cv: action.cv, lastDeleted: null };
    case 'clear':
      return { cv: emptyCV(cv.settings), lastDeleted: null };
  }
}
