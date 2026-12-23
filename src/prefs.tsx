import { useCallback, useEffect, useState } from 'react';
import type { Lang } from './cv/types';
import { detectLang } from './i18n';

export type ThemePref = 'system' | 'light' | 'dark';

interface Prefs {
  lang: Lang;
  theme: ThemePref;
}

const KEY = 'cv-builder:prefs';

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

function resolve(theme: ThemePref): 'light' | 'dark' {
  if (theme !== 'system') return theme;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Interface preferences (language and theme), kept separate from the CV data. */
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(read);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // storage blocked: preferences just won't persist
    }
    document.documentElement.lang = prefs.lang;
  }, [prefs]);

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = resolve(prefs.theme);
    };
    apply();
    if (prefs.theme !== 'system') return;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener('change', apply);
    return () => mq?.removeEventListener('change', apply);
  }, [prefs.theme]);

  const setLang = useCallback((lang: Lang) => setPrefs((p) => ({ ...p, lang })), []);
  const setTheme = useCallback((theme: ThemePref) => setPrefs((p) => ({ ...p, theme })), []);
  return { ...prefs, setLang, setTheme };
}
