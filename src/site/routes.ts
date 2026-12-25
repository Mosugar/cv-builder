import type { Lang } from '../cv/types';
import { GUIDE_LIST, type GuideId } from './guides/list';

export type Route =
  | { kind: 'chooser'; path: '/' }
  | { kind: 'landing'; lang: Lang; path: string }
  | { kind: 'editor'; lang: Lang; path: string }
  | { kind: 'check'; lang: Lang; path: string }
  | { kind: 'guide'; lang: Lang; path: string; guide: GuideId }
  | { kind: 'privacy'; lang: Lang; path: string }
  | { kind: 'notFound'; path: string };

export const LANGS: Lang[] = ['fr', 'en'];

export const homePath = (lang: Lang) => `/${lang}`;
export const editorPath = (lang: Lang) => `/${lang}/editor`;
/** "See what software reads in your CV", named as people search for it in each language. */
export const checkPath = (lang: Lang) => (lang === 'fr' ? '/fr/tester-cv-ats' : '/en/ats-cv-check');
export const privacyPath = (lang: Lang) => (lang === 'fr' ? '/fr/confidentialite' : '/en/privacy');

/** Every page built as static HTML, in the order of the sitemap. */
export function allRoutes(): Route[] {
  return [
    { kind: 'chooser', path: '/' },
    ...LANGS.map((lang): Route => ({ kind: 'landing', lang, path: homePath(lang) })),
    ...LANGS.map((lang): Route => ({ kind: 'editor', lang, path: editorPath(lang) })),
    ...LANGS.map((lang): Route => ({ kind: 'check', lang, path: checkPath(lang) })),
    ...GUIDE_LIST.map((g): Route => ({ kind: 'guide', lang: g.lang, path: g.path, guide: g.id })),
    ...LANGS.map((lang): Route => ({ kind: 'privacy', lang, path: privacyPath(lang) })),
  ];
}

/** The page for an address; a trailing slash is ignored. */
export function routeFor(pathname: string): Route {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return allRoutes().find((r) => r.path === path) ?? { kind: 'notFound', path };
}

export function routeLang(route: Route): Lang | null {
  return 'lang' in route ? route.lang : null;
}
