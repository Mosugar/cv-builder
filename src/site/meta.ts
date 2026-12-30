import { AUTHORS, REPO_URL, SITE_URL } from '../config';
import type { Lang } from '../cv/types';
import { MESSAGES } from '../i18n';
import { guideById } from './guides';
import { PRIVACY } from './privacy';
import { LANGS, checkPath, homePath, privacyPath, type Route } from './routes';

export interface PageMeta {
  lang: Lang;
  title: string;
  description: string;
  /** Path of the canonical address, without the domain. */
  path: string;
  /** Translations of this page, including itself; empty when it has none. */
  alternates: Array<{ hreflang: string; path: string }>;
  noindex: boolean;
  ogImage: string;
  jsonLd: object | null;
}

const OG_LOCALE: Record<Lang, string> = { fr: 'fr_FR', en: 'en_US' };

/** Google Search Console ownership check, on every page (the HTML file method fails: cleanUrls redirects .html). */
const GOOGLE_SITE_VERIFICATION = '<meta name="google-site-verification" content="jPs0bf0g0jauIlJrSDAhfnNRqDcvmAwR7S_cDWL1tdg" />';

/** Structured data for the app itself: free, with no ratings or reviews. */
function webApplication(lang: Lang) {
  const t = MESSAGES[lang].site;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'CV Builder',
    url: SITE_URL + homePath(lang),
    description: t.description,
    inLanguage: lang,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    author: AUTHORS.map((a) => ({ '@type': 'Person', name: a.name, url: a.url })),
    license: 'https://opensource.org/licenses/MIT',
    // codeRepository belongs to SoftwareSourceCode, not to apps: the repository is linked as the same thing instead.
    sameAs: REPO_URL,
  };
}

const homeAlternates = [...LANGS.map((l) => ({ hreflang: l, path: homePath(l) })), { hreflang: 'x-default', path: '/' }];

export function pageMeta(route: Route): PageMeta {
  switch (route.kind) {
    case 'chooser': {
      const en = MESSAGES.en.site;
      return {
        lang: 'en',
        title: 'CV Builder – free CV builder · créateur de CV gratuit',
        description: `${en.description} ${MESSAGES.fr.site.description}`,
        path: '/',
        alternates: homeAlternates,
        noindex: false,
        ogImage: '/og-en.png',
        jsonLd: null,
      };
    }
    case 'landing': {
      const t = MESSAGES[route.lang].site;
      return {
        lang: route.lang,
        title: t.title,
        description: t.description,
        path: route.path,
        alternates: homeAlternates,
        noindex: false,
        ogImage: `/og-${route.lang}.png`,
        jsonLd: webApplication(route.lang),
      };
    }
    case 'editor': {
      const t = MESSAGES[route.lang].site;
      return {
        lang: route.lang,
        title: t.editorTitle,
        description: t.editorDescription,
        path: route.path,
        alternates: [],
        noindex: true,
        ogImage: `/og-${route.lang}.png`,
        jsonLd: null,
      };
    }
    case 'check': {
      const c = MESSAGES[route.lang].site.check;
      return {
        lang: route.lang,
        title: c.title,
        description: c.description,
        path: route.path,
        alternates: LANGS.map((l) => ({ hreflang: l, path: checkPath(l) })),
        noindex: false,
        ogImage: `/og-${route.lang}.png`,
        jsonLd: null,
      };
    }
    case 'guide': {
      const g = guideById(route.guide)!;
      const other = guideById(g.translation);
      return {
        lang: g.lang,
        title: g.title,
        description: g.description,
        path: g.path,
        alternates: other ? [g, other].map((x) => ({ hreflang: x.lang, path: x.path })) : [],
        noindex: g.draft,
        ogImage: `/og-${g.lang}.png`,
        jsonLd: null,
      };
    }
    case 'privacy': {
      const p = PRIVACY[route.lang];
      return {
        lang: route.lang,
        title: p.title,
        description: p.description,
        path: route.path,
        alternates: LANGS.map((l) => ({ hreflang: l, path: privacyPath(l) })),
        noindex: false,
        ogImage: `/og-${route.lang}.png`,
        jsonLd: null,
      };
    }
    case 'notFound':
      return {
        lang: 'fr',
        title: 'Page introuvable · Page not found – CV Builder',
        description: `${MESSAGES.fr.site.notFoundBody} ${MESSAGES.en.site.notFoundBody}`,
        path: '/404',
        alternates: [],
        noindex: true,
        ogImage: '/og-fr.png',
        jsonLd: null,
      };
  }
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The <head> tags of a page, as HTML. */
export function headTags(m: PageMeta): string {
  const url = (path: string) => SITE_URL + path;
  // Every page uses the preview image in its own language.
  const imageAlt = escape(MESSAGES[m.lang].site.ogImageAlt);
  const otherLocales = m.alternates.flatMap((a) => (a.hreflang !== m.lang && a.hreflang in OG_LOCALE ? [OG_LOCALE[a.hreflang as Lang]] : []));
  const tags = [
    `<title>${escape(m.title)}</title>`,
    `<meta name="description" content="${escape(m.description)}" />`,
    m.noindex ? '<meta name="robots" content="noindex" />' : '',
    GOOGLE_SITE_VERIFICATION,
    // A missing page has no address of its own to point to.
    m.path === '/404' ? '' : `<link rel="canonical" href="${url(m.path)}" />`,
    ...m.alternates.map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${url(a.path)}" />`),
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="CV Builder" />',
    `<meta property="og:title" content="${escape(m.title)}" />`,
    `<meta property="og:description" content="${escape(m.description)}" />`,
    m.path === '/404' ? '' : `<meta property="og:url" content="${url(m.path)}" />`,
    `<meta property="og:image" content="${url(m.ogImage)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${imageAlt}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[m.lang]}" />`,
    ...otherLocales.map((l) => `<meta property="og:locale:alternate" content="${l}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:image" content="${url(m.ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${imageAlt}" />`,
    m.jsonLd ? `<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, '\\u003c')}</script>` : '',
  ];
  return tags.filter(Boolean).join('\n    ');
}
