import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import type { Lang } from './cv/types';
import { I18nContext, MESSAGES } from './i18n';
import { usePrefs, type ThemePref } from './prefs';
import { useOldHost } from './site/oldHost';
import { editorPath, homePath } from './site/routes';

// Only needed at a former address, so it is not part of the main script.
const MovedNotice = lazy(() => import('./site/MovedNotice').then((m) => ({ default: m.MovedNotice })));

export type PageProps = { theme: ThemePref; setTheme: (t: ThemePref) => void };

/** The landing page or the editor, in the language of the address (/fr, /en/editor…). */
export function App({ kind, lang: initialLang, Page }: { kind: 'landing' | 'editor'; lang: Lang; Page: ComponentType<PageProps> }) {
  const prefs = usePrefs();
  const [lang, setLangState] = useState(initialLang);
  const { setLang: savePref } = prefs;

  const setLang = useCallback(
    (next: Lang) => {
      savePref(next);
      // Each home page is its own static page; the editor just changes its address.
      if (kind === 'landing') return window.location.assign(homePath(next));
      window.history.replaceState(window.history.state, '', editorPath(next) + window.location.search + window.location.hash);
      setLangState(next);
    },
    [kind, savePref],
  );

  const i18n = useMemo(() => ({ lang, t: MESSAGES[lang], setLang }), [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    if (kind === 'editor') document.title = MESSAGES[lang].site.editorTitle;
  }, [kind, lang]);

  const oldHost = useOldHost();

  return (
    <I18nContext.Provider value={i18n}>
      {oldHost ? (
        <Suspense fallback={null}>
          <MovedNotice />
        </Suspense>
      ) : null}
      <Page theme={prefs.theme} setTheme={prefs.setTheme} />
    </I18nContext.Provider>
  );
}
