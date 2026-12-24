import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '../components/ui/Controls';
import { AUTHORS, REPO_URL } from '../config';
import type { Lang } from '../cv/types';
import { I18nContext, MESSAGES } from '../i18n';
import { CvSheet } from './CvSheet';
import { exampleHref, guideById, visibleGuides, type Guide } from './guides';
import { editorPath, homePath } from './routes';

function Credits({ lang }: { lang: Lang }) {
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

function Shell({ lang, other, children }: { lang: Lang; other: { href: string; label: string; lang: Lang }; children: ReactNode }) {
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

export function GuidePage({ guide }: { guide: Guide }) {
  const t = MESSAGES[guide.lang].site;
  const translation = guideById(guide.translation);
  const other: Lang = guide.lang === 'fr' ? 'en' : 'fr';
  const related = visibleGuides(guide.lang, guide.draft).filter((g) => g.id !== guide.id);
  const example = guide.example();
  return (
    <Shell
      lang={guide.lang}
      other={translation ? { href: translation.path, label: t.translation, lang: other } : { href: homePath(other), label: t.otherLanguage, lang: other }}
    >
      <main id="content" className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        {guide.draft ? (
          <p className="mb-8 rounded-lg border border-line bg-warn-soft px-4 py-3 text-sm text-ink" role="note" data-testid="draft-banner">
            {t.draft}
          </p>
        ) : null}
        <p className="eyebrow mb-4">
          <a href={homePath(guide.lang)} className="underline-offset-2 hover:underline">
            CV Builder
          </a>{' '}
          · {t.guides}
        </p>
        <h1 className="font-display text-[clamp(2.4rem,6vw,3.75rem)] leading-[1.02]">{guide.h1}</h1>
        {guide.intro.map((p) => (
          <p key={p} className="mt-5 text-lg leading-relaxed text-muted">
            {p}
          </p>
        ))}
        <a href={exampleHref(guide)} className="btn-primary mt-8 px-5 py-3">
          {t.openExample}
          <ArrowRight className="size-5" aria-hidden />
        </a>

        {guide.sections.map((s) => (
          <section key={s.title} className="mt-12">
            <h2 className="font-display text-3xl leading-tight">{s.title}</h2>
            {s.blocks.map((b, i) =>
              'p' in b ? (
                <p key={i} className="mt-4 leading-relaxed">
                  {b.p}
                </p>
              ) : (
                <ul key={i} className="mt-4 list-disc space-y-2 pl-6 leading-relaxed marker:text-accent-text">
                  {b.ul.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}

        <section className="mt-14 rounded-xl bg-surface p-4 sm:p-8" aria-labelledby="example">
          <h2 id="example" className="font-display text-3xl leading-tight">
            {guide.exampleTitle}
          </h2>
          <p className="mt-3 leading-relaxed text-muted">{guide.exampleIntro}</p>
          <div className="mt-6">
            <CvSheet cv={example} />
          </div>
          <a href={exampleHref(guide)} className="btn-primary mt-6 px-5 py-3">
            {t.openExample}
            <ArrowRight className="size-5" aria-hidden />
          </a>
          <p className="mt-3 text-sm text-muted">{t.exampleNote}</p>
        </section>

        {related.length ? (
          <nav className="mt-14" aria-labelledby="related">
            <h2 id="related" className="font-display text-3xl leading-tight">
              {t.otherGuides}
            </h2>
            <ul className="mt-4 space-y-2">
              {related.map((g) => (
                <li key={g.id}>
                  <a href={g.path} className="font-medium text-accent-text underline underline-offset-2">
                    {g.h1}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </main>
    </Shell>
  );
}

/** "/": both languages side by side. A small script marks the one the browser prefers, without choosing it. */
export function Chooser() {
  const card = (lang: Lang, name: string, suggested: string) => {
    const t = MESSAGES[lang];
    return (
      <a
        href={homePath(lang)}
        hrefLang={lang}
        lang={lang}
        data-lang={lang}
        className="group flex flex-col rounded-xl border border-line bg-surface p-6 transition-colors hover:border-ink data-[suggested]:border-ink sm:p-8"
      >
        {/* Space is kept for the badge, so marking a card never moves the page. */}
        <span className="invisible self-start rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-bg group-data-[suggested]:visible">
          {suggested}
        </span>
        <span className="mt-3 font-display text-4xl leading-none">{name}</span>
        <span className="mt-3 leading-relaxed text-muted">{t.landing.title}</span>
        <span className="mt-6 inline-flex items-center gap-1.5 font-semibold text-accent-text">
          {t.site.createCv}
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </a>
    );
  };
  return (
    <I18nContext.Provider value={{ lang: 'en', t: MESSAGES.en, setLang: () => {} }}>
      <div className="flex min-h-dvh flex-col bg-bg text-ink">
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-20">
          <Logo />
          <h1 className="mt-10 font-display text-[clamp(2.5rem,7vw,4.5rem)] leading-[1.02]">
            <span lang="fr">Créateur de CV gratuit</span>
            <span className="text-muted"> · </span>
            <span>Free CV builder</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            <span lang="fr">Sans compte, sans filigrane, tout reste dans votre navigateur.</span>{' '}
            <span>No account, no watermark, everything stays in your browser.</span>
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {card('fr', 'Français', 'Suggéré pour votre navigateur')}
            {card('en', 'English', 'Suggested for your browser')}
          </div>
        </main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between">
            <Logo />
            <Credits lang="en" />
          </div>
        </footer>
      </div>
    </I18nContext.Provider>
  );
}

export function NotFound() {
  return (
    <I18nContext.Provider value={{ lang: 'fr', t: MESSAGES.fr, setLang: () => {} }}>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center bg-bg px-4 py-16 text-ink sm:px-6">
        <a href="/" className="self-start rounded-md" aria-label="CV Builder">
          <Logo />
        </a>
        <p className="eyebrow mt-12">404</p>
        <h1 className="mt-3 font-display text-[clamp(2.5rem,7vw,4.5rem)] leading-[1.02]">
          {MESSAGES.fr.site.notFoundTitle}
          <span className="text-muted"> · </span>
          <span lang="en">{MESSAGES.en.site.notFoundTitle}</span>
        </h1>
        <p className="mt-5 text-lg text-muted">
          {MESSAGES.fr.site.notFoundBody} <span lang="en">{MESSAGES.en.site.notFoundBody}</span>
        </p>
        <ul className="mt-8 flex flex-wrap gap-3">
          <li>
            <a href={homePath('fr')} hrefLang="fr" className="btn-primary px-5">
              {MESSAGES.fr.site.backHome}
            </a>
          </li>
          <li>
            <a href={homePath('en')} hrefLang="en" lang="en" className="btn-outline px-5">
              {MESSAGES.en.site.backHome}
            </a>
          </li>
        </ul>
      </main>
    </I18nContext.Provider>
  );
}
