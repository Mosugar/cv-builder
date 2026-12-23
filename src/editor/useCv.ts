import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { loadCV, saveCV } from '../cv/storage';
import { initialState, reducer, type Action } from '../cv/store';
import type { Lang } from '../cv/types';

export type SaveStatus = 'saved' | 'saving' | 'error';

const SAVE_DELAY = 400;

/** The CV state, restored from localStorage on start and saved automatically after each change. */
export function useCv(lang: Lang) {
  const [state, rawDispatch] = useReducer(reducer, undefined, () => initialState(loadCV(lang)));
  const [status, setStatus] = useState<SaveStatus>('saved');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus('saving');
    const timer = window.setTimeout(() => setStatus(saveCV(state.cv) ? 'saved' : 'error'), SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [state.cv]);

  // Save immediately if the tab is closed during the debounce window.
  const latest = useRef(state.cv);
  useEffect(() => {
    latest.current = state.cv;
  }, [state.cv]);
  useEffect(() => {
    const flush = () => saveCV(latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // Stamp each change with its time so quick typing in one field is grouped into one undo step.
  const dispatch = useCallback(
    (action: Action) => rawDispatch('at' in action || action.type === 'undo' || action.type === 'redo' || action.type === 'dismissDeleted' ? action : { ...action, at: Date.now() }),
    [],
  );
  return { state, dispatch, status, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

export type CvDispatch = (action: Action) => void;
