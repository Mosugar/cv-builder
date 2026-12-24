import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles.css';
import { App } from './App';
import { SITE_URL } from './config';
import { isOldHost } from './site/oldHost';
import { routeFor } from './site/routes';

async function start() {
  // At a former address, only visitors with CVs saved there stay, to export them.
  if (isOldHost() && !(await import('./cv/storage')).hasSavedWork()) {
    window.location.replace(SITE_URL + window.location.pathname + window.location.search + window.location.hash);
    return;
  }

  const root = document.getElementById('root')!;
  const route = routeFor(window.location.pathname);
  let page: ReactNode;
  if (route.kind === 'check') {
    const { CheckPage } = await import('./site/CheckPage');
    page = <CheckPage lang={route.lang} />;
  } else if (route.kind === 'landing' || route.kind === 'editor') {
    const Page = route.kind === 'editor' ? (await import('./editor/Editor')).default : (await import('./landing/Landing')).default;
    page = <App kind={route.kind} lang={route.lang} Page={Page} />;
  } else {
    // Built as static HTML without this script; rendered here only by the dev server.
    const { StaticPage } = await import('./site/StaticPage');
    page = <StaticPage route={route} />;
  }

  const tree = <StrictMode>{page}</StrictMode>;
  if (root.hasChildNodes()) hydrateRoot(root, tree);
  else createRoot(root).render(tree);
}

void start();
