import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '../components/ui/Controls';
import { AUTHORS, REPO_URL } from '../config';
import type { Lang } from '../cv/types';
import { I18nContext, MESSAGES } from '../i18n';
import { editorPath, homePath, privacyPath } from './routes';

export function Credits({ lang }: { lang: Lang }) {
  const l = MESSAGES[lang].landing;
  return (
    <p>
      {l.footerMadeBy}{' '}
      <a className="font-medium text-ink underline-offset-2 hover:underline" href={AUTHORS[0].url}>
        {AUTHORS[0].name}
      </a>{' '}
      {l.footerAnd}{' '}
      <a className="font-medium text-ink underline-offset-2 hover:underline" href={AUTHORS[1].url}>
        {AUTHORS[1].name}
      </a>
      . {l.footerLicense}.
    </p>
  );
}

/** The frame of the guides and the check pages: header with the other language, footer with credits. */
export function Shell({ lang, other, children }: { lang: Lang; other: { href: string; label: string; lang: Lang }; children: ReactNode }) {
  const t = MESSAGES[lang];
  return (
    <I18nContext.Provider value={{ lang, t, setLang: () => {} }}>
      <div className="min-h-dvh bg-bg text-ink">
        <a href="#content" className="sr-only z-50 rounded bg-ink px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          {t.skipToContent}
        </a>
        <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
          <a href={homePath(lang)} className="rounded-md" aria-label={`${t.appName} – ${t.site.home}`}>
            <Logo />
          </a>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <a href={other.href} hrefLang={other.lang} lang={other.lang} className="btn-ghost px-3">
              {other.label}
            </a>
            <a href={editorPath(lang)} className="btn-primary px-4">
              {t.site.createCv}
            </a>
          </div>
        </header>
        {children}
        <footer className="mt-16 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between">
            <Logo />
            <Credits lang={lang} />
            <a href={privacyPath(lang)} className="font-medium text-ink underline-offset-2 hover:underline">
              {t.landing.privacyLink}
            </a>
            <a href={REPO_URL} className="inline-flex items-center gap-1 font-medium text-ink underline-offset-2 hover:underline">
              {t.landing.footerSource}
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          </div>
        </footer>
      </div>
    </I18nContext.Provider>
  );
}
