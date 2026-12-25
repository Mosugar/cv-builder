/* eslint-disable react-refresh/only-export-components -- build-time server entry, never hot-reloaded */
// Server entry, used only at build time by scripts/prerender.mjs to write static HTML.
// "/fr" is written as fr.html: both Vercel (cleanUrls) and `vite preview` serve it at /fr.
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { MESSAGES } from './i18n';
import Landing from './landing/Landing';
import { headTags, pageMeta } from './site/meta';
import { allRoutes, type Route } from './site/routes';
import { StaticPage } from './site/StaticPage';
import { CheckPage } from './site/CheckPage';

export interface BuiltPage {
  /** Where to write the page, relative to dist/. */
  file: string;
  lang: string;
  head: string;
  /** HTML inside <div id="root">. */
  body: string;
  /** Shown before the root when JavaScript is off. */
  noscript: string;
  /** Whether the page loads the app's script. Static pages need none. */
  script: boolean;
  /** Pre-rendered and hydrated: its animated text needs a fallback without JavaScript. */
  hydrated: boolean;
}

function build(route: Route): BuiltPage {
  const meta = pageMeta(route);
  const page = { lang: meta.lang, head: headTags(meta), body: '', noscript: '', script: false, hydrated: false };
  switch (route.kind) {
    case 'landing':
      return { ...page, file: `${route.lang}.html`, body: renderToString(<App kind="landing" lang={route.lang} Page={Landing} />), script: true, hydrated: true };
    case 'editor':
      // The editor is drawn in the browser.
      return { ...page, file: `${route.lang}/editor.html`, noscript: MESSAGES[route.lang].site.noscript, script: true };
    case 'check':
      // Real content without JavaScript; the drop zone comes alive once the script runs.
      return { ...page, file: `${route.path.slice(1)}.html`, body: renderToString(<CheckPage lang={route.lang} />), script: true };
    case 'chooser':
      return { ...page, file: 'index.html', body: renderToString(<StaticPage route={route} />) };
    case 'guide':
    case 'privacy':
      return { ...page, file: `${route.path.slice(1)}.html`, body: renderToString(<StaticPage route={route} />) };
    case 'notFound':
      return { ...page, file: '404.html', body: renderToString(<StaticPage route={route} />) };
  }
}

export function buildPages(): BuiltPage[] {
  return [...allRoutes(), { kind: 'notFound', path: '/404' } as const].map(build);
}

/** Addresses for the sitemap: indexable pages only. */
export function sitemapPaths(): string[] {
  return allRoutes()
    .filter((r) => !pageMeta(r).noindex)
    .map((r) => r.path);
}

export { OLD_HOSTS, SITE_URL } from './config';
