import { emptyCV, newEntry, sectionOrder } from './defaults';
import type { CV, CVSettings, Contact, Design, Layout, ListEntryMap, ListSection, Photo, SectionId } from './types';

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
  | ({ type: 'design'; patch: Partial<Design> } & Meta)
  | ({ type: 'layout'; patch: Partial<Layout> } & Meta)
  | ({ type: 'photo'; photo: Photo | null } & Meta)
  | ({ type: 'addSection'; id: string; title: string } & Meta)
  | ({ type: 'renameSection'; id: string; title: string } & Meta)
  | ({ type: 'removeSection'; id: string } & Meta)
  | ({ type: 'add'; section: ListSection; id?: string; init?: Partial<ListEntryMap[ListSection]> } & Meta)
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
    case 'design':
      return { ...cv, design: { ...cv.design, ...action.patch, colors: { ...cv.design.colors, ...action.patch.colors } } };
    case 'layout':
      return { ...cv, layout: { ...cv.layout, ...action.patch } };
    case 'photo':
      return { ...cv, photo: action.photo };
    case 'addSection': {
      const key: SectionId = `custom:${action.id}`;
      return {
        ...cv,
        customSections: [...cv.customSections, { id: action.id, title: action.title }],
        layout: { ...cv.layout, order: [...sectionOrder(cv), key] },
      };
    }
    case 'renameSection':
      return {
        ...cv,
        customSections: cv.customSections.map((s) => (s.id === action.id ? { ...s, title: action.title } : s)),
      };
    case 'removeSection': {
      const key: SectionId = `custom:${action.id}`;
      return {
        ...cv,
        customSections: cv.customSections.filter((s) => s.id !== action.id),
        custom: cv.custom.filter((e) => e.sectionId !== action.id),
        layout: { order: cv.layout.order.filter((id) => id !== key), hidden: cv.layout.hidden.filter((id) => id !== key) },
      };
    }
    case 'add': {
      const entry = { ...newEntry(action.section), ...action.init } as ListEntryMap[ListSection];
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
      // Custom entries of all sections share one list: move past the next entry of the same section.
      const list = [...getList(cv, action.section)];
      const from = list.findIndex((e) => e.id === action.id);
      if (from === -1) return cv;
      const group = (e: ListEntryMap[ListSection]) => ('sectionId' in e ? e.sectionId : '');
      let to = from + action.offset;
      while (to >= 0 && to < list.length && group(list[to]!) !== group(list[from]!)) to += action.offset;
      if (to < 0 || to >= list.length) return cv;
      [list[from], list[to]] = [list[to]!, list[from]!];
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
    case 'design':
      // Dragging a slider or a colour picker is one step.
      return `design.${Object.keys(action.patch).sort().join(',')}.${Object.keys(action.patch.colors ?? {}).join(',')}`;
    case 'renameSection':
      return `renameSection.${action.id}`;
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
