import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Lang } from './cv/types';
import { detectLang } from './i18n';

export type ThemePref = 'system' | 'light' | 'dark';

interface Prefs {
  /** The last language chosen; the address decides the language of each page. */
  lang: Lang;
  theme: ThemePref;
}

const KEY = 'cv-builder:prefs';
// What the static HTML is rendered with; the browser's saved choice replaces it after hydration.
const SERVER: Prefs = { lang: 'en', theme: 'system' };

function read(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>;
    return {
      lang: p.lang === 'fr' || p.lang === 'en' ? p.lang : detectLang(),
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'system',
    };
  } catch {
    return { lang: detectLang(), theme: 'system' };
  }
}

let current: Prefs | null = null;
const listeners = new Set<() => void>();
const get = () => (current ??= read());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function set(patch: Partial<Prefs>) {
  current = { ...get(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // storage blocked: preferences just won't persist
  }
  listeners.forEach((fn) => fn());
}

function resolve(theme: ThemePref): 'light' | 'dark' {
  if (theme !== 'system') return theme;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Interface preferences (language and theme), kept separate from the CV data. */
export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, get, () => SERVER);

  useEffect(() => {
    // Read the stored value, not the server default the first render may still hold.
    const theme = get().theme;
    const apply = () => {
      document.documentElement.dataset.theme = resolve(theme);
    };
    apply();
    if (theme !== 'system') return;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener('change', apply);
    return () => mq?.removeEventListener('change', apply);
  }, [prefs.theme]);

  const setLang = useCallback((lang: Lang) => set({ lang }), []);
  const setTheme = useCallback((theme: ThemePref) => set({ theme }), []);
  return { ...prefs, setLang, setTheme };
}
