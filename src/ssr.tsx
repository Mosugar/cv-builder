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
import { SUPABASE_URL } from './account/gate';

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

/**
 * The Content Security Policy of every page: scripts, styles, fonts and requests from this site
 * only, plus the inline scripts listed by their hash. The one other address allowed is the
 * Supabase project, which only the optional account talks to.
 */
export function contentSecurityPolicy(scriptHashes: string[]): string {
  const origin = SUPABASE_URL ? new URL(SUPABASE_URL).origin : '';
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' lets the PDF layout engine compile its WebAssembly; it does not allow eval().
    ["script-src 'self' 'wasm-unsafe-eval'", ...scriptHashes.map((h) => `'${h}'`)].join(' '),
    // Attributes such as style="…" written by React; no stylesheet comes from elsewhere.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    ['connect-src', "'self'", 'blob:', 'data:', origin].filter(Boolean).join(' '),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

export { OLD_HOSTS, SITE_URL } from './config';
