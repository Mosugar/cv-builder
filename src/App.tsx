import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { I18nContext, MESSAGES } from './i18n';
import { usePrefs } from './prefs';

const Editor = lazy(() => import('./editor/Editor'));
const Landing = lazy(() => import('./landing/Landing'));

export type Route = 'landing' | 'editor';

function currentRoute(): Route {
  return window.location.hash.startsWith('#/editor') ? 'editor' : 'landing';
}

export function App() {
  const prefs = usePrefs();
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const i18n = useMemo(
    () => ({ lang: prefs.lang, t: MESSAGES[prefs.lang], setLang: prefs.setLang }),
    [prefs.lang, prefs.setLang],
  );

  useEffect(() => {
    document.title =
      route === 'editor'
        ? `${i18n.t.appName} – ${i18n.t.nav.openEditor}`
        : i18n.lang === 'fr'
          ? 'CV Builder – des CV gratuits, privés et compatibles ATS'
          : 'CV Builder – free, private, ATS-friendly CVs';
  }, [route, i18n]);

  return (
    <I18nContext.Provider value={i18n}>
      <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
        {route === 'editor' ? (
          <Editor theme={prefs.theme} setTheme={prefs.setTheme} />
        ) : (
          <Landing theme={prefs.theme} setTheme={prefs.setTheme} />
        )}
      </Suspense>
    </I18nContext.Provider>
  );
}
