import { emptyCV, newEntry } from './defaults';
import type { CV, CVSettings, Contact, ListEntryMap, ListSection } from './types';

export interface DeletedEntry {
  section: ListSection;
  index: number;
  entry: ListEntryMap[ListSection];
  /** History position right after the deletion, so "Undo" in the notice only applies while it is the latest step. */
  revision: number;
}

export interface State {
  cv: CV;
  /** Earlier versions of the CV, most recent last. */
  past: CV[];
  /** Versions that were undone, most recent last. */
  future: CV[];
  /** Grouping key and time of the last recorded change, so typing in one field becomes one step. */
  lastKey: string | null;
  lastAt: number;
  /** Increases with every recorded change, undo and redo. */
  revision: number;
  /** The most recent deletion, used to show a notice with "Undo". */
  lastDeleted: DeletedEntry | null;
}

/** Fields shared by every editing action: `at` is the time of the change, `transient` skips the history. */
interface Meta {
  at?: number;
  transient?: boolean;
}

export type Action =
  | ({ type: 'contact'; field: keyof Contact; value: string } & Meta)
  | ({ type: 'summary'; value: string } & Meta)
  | ({ type: 'settings'; patch: Partial<CVSettings> } & Meta)
  | ({ type: 'add'; section: ListSection; id?: string } & Meta)
  | ({ type: 'update'; section: ListSection; id: string; patch: Partial<ListEntryMap[ListSection]> } & Meta)
  | ({ type: 'remove'; section: ListSection; id: string } & Meta)
  | ({ type: 'move'; section: ListSection; id: string; offset: -1 | 1 } & Meta)
  | ({ type: 'replace'; cv: CV } & Meta)
  | ({ type: 'clear' } & Meta)
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'dismissDeleted' };

export const HISTORY_LIMIT = 100;
const GROUP_WINDOW = 1500;

export function initialState(cv: CV): State {
  return { cv, past: [], future: [], lastKey: null, lastAt: 0, revision: 0, lastDeleted: null };
}

function setList<S extends ListSection>(cv: CV, section: S, list: ListEntryMap[S][]): CV {
  return { ...cv, [section]: list };
}

function getList<S extends ListSection>(cv: CV, section: S): ListEntryMap[S][] {
  return cv[section] as ListEntryMap[S][];
}

/** Applies one editing action to the CV. Pure: returns the same object when nothing changes. */
export function applyEdit(cv: CV, action: Exclude<Action, { type: 'undo' | 'redo' | 'dismissDeleted' }>): CV {
  switch (action.type) {
    case 'contact':
      if (cv.contact[action.field] === action.value) return cv;
      return { ...cv, contact: { ...cv.contact, [action.field]: action.value } };
    case 'summary':
      return cv.summary === action.value ? cv : { ...cv, summary: action.value };
    case 'settings':
      return { ...cv, settings: { ...cv.settings, ...action.patch } };
    case 'add': {
      const entry = newEntry(action.section);
      if (action.id) entry.id = action.id;
      return setList(cv, action.section, [...getList(cv, action.section), entry]);
    }
    case 'update': {
      const list = getList(cv, action.section).map((e) => (e.id === action.id ? { ...e, ...action.patch } : e));
      return setList(cv, action.section, list);
    }
    case 'remove': {
      const list = getList(cv, action.section);
      if (!list.some((e) => e.id === action.id)) return cv;
      return setList(cv, action.section, list.filter((e) => e.id !== action.id));
    }
    case 'move': {
      const list = [...getList(cv, action.section)];
      const from = list.findIndex((e) => e.id === action.id);
      const to = from + action.offset;
      if (from === -1 || to < 0 || to >= list.length) return cv;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item!);
      return setList(cv, action.section, list);
    }
    case 'replace':
      return action.cv;
    case 'clear':
      return emptyCV(cv.settings);
  }
}

/** Changes with the same key, made in quick succession, are merged into one undo step. */
function groupKey(action: Action): string | null {
  switch (action.type) {
    case 'contact':
      return `contact.${action.field}`;
    case 'summary':
      return 'summary';
    case 'update':
      return `update.${action.section}.${action.id}.${Object.keys(action.patch).sort().join(',')}`;
    default:
      return null;
  }
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        ...state,
        cv: previous,
        past: state.past.slice(0, -1),
        future: [...state.future, state.cv],
        lastKey: null,
        revision: state.revision + 1,
        lastDeleted: null,
      };
    }
    case 'redo': {
      const next = state.future[state.future.length - 1];
      if (!next) return state;
      return {
        ...state,
        cv: next,
        past: [...state.past, state.cv].slice(-HISTORY_LIMIT),
        future: state.future.slice(0, -1),
        lastKey: null,
        revision: state.revision + 1,
        lastDeleted: null,
      };
    }
    case 'dismissDeleted':
      return state.lastDeleted ? { ...state, lastDeleted: null } : state;
    default: {
      const cv = applyEdit(state.cv, action);
      if (cv === state.cv) return state;
      if (action.transient) return { ...state, cv };

      const at = action.at ?? Date.now();
      const key = groupKey(action);
      const merge = key !== null && key === state.lastKey && at - state.lastAt < GROUP_WINDOW;
      const revision = merge ? state.revision : state.revision + 1;
      let lastDeleted: DeletedEntry | null = null;
      if (action.type === 'remove') {
        const list = getList(state.cv, action.section);
        const index = list.findIndex((e) => e.id === action.id);
        lastDeleted = { section: action.section, index, entry: list[index]!, revision };
      }
      return {
        cv,
        past: merge ? state.past : [...state.past, state.cv].slice(-HISTORY_LIMIT),
        future: [],
        lastKey: key,
        lastAt: at,
        revision,
        lastDeleted,
      };
    }
  }
}
