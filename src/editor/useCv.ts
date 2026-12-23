import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { loadCV, saveCV } from '../cv/storage';
import { initialState, reducer, type Action } from '../cv/store';
import type { CV, Lang } from '../cv/types';

export type SaveStatus = 'saved' | 'saving' | 'error';

const SAVE_DELAY = 400;

/** The CV state, restored from localStorage on start and saved automatically after each change. */
export function useCv(id: string, lang: Lang) {
  const [state, rawDispatch] = useReducer(reducer, undefined, () => initialState(loadCV(id, lang)));
  // "Saving" is derived from the last saved version rather than set on every change: an extra
  // state update per keystroke made React restore stale input values during fast typing.
  const [saved, setSaved] = useState<{ cv: CV; ok: boolean }>(() => ({ cv: state.cv, ok: true }));
  const status: SaveStatus = saved.cv !== state.cv ? 'saving' : saved.ok ? 'saved' : 'error';

  useEffect(() => {
    if (saved.cv === state.cv) return;
    const cv = state.cv;
    const timer = window.setTimeout(() => setSaved({ cv, ok: saveCV(id, cv) }), SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [id, state.cv, saved.cv]);

  // Save immediately if the tab is closed during the debounce window, and only then: an
  // unchanged CV is never written back (it may have been deleted or cleared meanwhile).
  const latest = useRef(state.cv);
  const lastSaved = useRef(saved.cv);
  useEffect(() => {
    latest.current = state.cv;
    lastSaved.current = saved.cv;
  }, [state.cv, saved.cv]);
  useEffect(() => {
    const flush = () => latest.current !== lastSaved.current && saveCV(id, latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [id]);

  // Stamp each change with its time so quick typing in one field is grouped into one undo step.
  const dispatch = useCallback(
    (action: Action) => rawDispatch('at' in action || action.type === 'undo' || action.type === 'redo' || action.type === 'dismissDeleted' ? action : { ...action, at: Date.now() }),
    [],
  );
  return { state, dispatch, status, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

export type CvDispatch = (action: Action) => void;
