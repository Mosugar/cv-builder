import { ArrowRight, ArrowUpRight, FileUp } from 'lucide-react';
import { Suspense, lazy, useSyncExternalStore } from 'react';
import { AUTHORS, REPO_URL } from '../config';
import { LangToggle, Logo, ThemeToggle } from '../components/ui/Controls';
import FadeContent from '../components/react-bits/FadeContent';
import ShinyText from '../components/react-bits/ShinyText';
import SplitText from '../components/react-bits/SplitText';
import { useMediaQuery, useResolvedTheme } from '../hooks';
import { hasSavedWork } from '../cv/storage';
import { useI18n } from '../i18n';
import type { ThemePref } from '../prefs';
import { visibleGuides } from '../site/guides';
import { checkPath, editorPath, homePath, privacyPath } from '../site/routes';
import { Specimen } from './Specimen';

const DotGrid = lazy(() => import('../components/react-bits/DotGrid'));

function canUseWebGL2(): boolean {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

// Read once: the landing page does not change saved CVs.
let savedWork: boolean | null = null;
const noop = () => () => {};
const readSavedWork = () => (savedWork ??= hasSavedWork());

function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <FadeContent blur duration={0.7} delay={delay} threshold={0.15} className={className}>
      {children}
    </FadeContent>
  );
}

export default function Landing({ theme, setTheme }: { theme: ThemePref; setTheme: (t: ThemePref) => void }) {
  const { t, lang } = useI18n();
  const l = t.landing;
  // Returning visitors with a saved CV go straight back to it. The static HTML says "Start".
  const returning = useSyncExternalStore(noop, readSavedWork, () => false);
  const guides = visibleGuides(lang);
  const cta = returning ? l.continueCta : l.cta;
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const wide = useMediaQuery('(min-width: 768px) and (pointer: fine)');
  const resolved = useResolvedTheme();
  const showGrid = wide && !reduced && canUseWebGL2();

  return (
    <div className="min-h-dvh overflow-x-clip bg-bg text-ink">
      <a href="#content" className="sr-only z-50 rounded bg-ink px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t.skipToContent}
      </a>

      <header className="relative z-20 mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
        <a href={homePath(lang)} className="rounded-md" aria-label={t.appName}>
          <Logo />
        </a>
        <div className="ml-auto flex items-center gap-2">
          <a href={REPO_URL} className="btn-ghost hidden px-3 sm:inline-flex" target="_blank" rel="noopener noreferrer">
            {t.nav.source}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
          <LangToggle />
          <div className="max-[400px]:hidden">
            <ThemeToggle theme={theme} setTheme={setTheme} />
          </div>
        </div>
      </header>

      <main id="content">
        {/* Hero */}
        <section className="relative isolate">
          <div
            className="absolute inset-0 -z-10 opacity-60 [background-image:radial-gradient(var(--line)_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_70%)]"
            aria-hidden
          />
          {showGrid && (
            <div className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_70%)]" aria-hidden>
              <Suspense fallback={null}>
                <DotGrid
                  dotSize={3}
                  gap={19}
                  baseColor={resolved === 'dark' ? '#3a3631' : '#d3ccbd'}
                  activeColor={resolved === 'dark' ? '#ff6a3d' : '#c93f1b'}
                  proximity={110}
                  shockRadius={200}
                  shockStrength={3}
                  swell={0.4}
                  glow={0.2}
                  intro={false}
                  className="h-full w-full"
                />
              </Suspense>
            </div>
          )}

          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 md:pt-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16 lg:pb-28">
            <div>
              <p className="eyebrow mb-5 flex items-center gap-2">
                <span className="inline-block size-1.5 rounded-full bg-accent" aria-hidden />
                <ShinyText
                  text={l.eyebrow}
                  color={resolved === 'dark' ? '#a49d90' : '#645e53'}
                  shineColor={resolved === 'dark' ? '#ffffff' : '#16140f'}
                  speed={3}
                  delay={2}
                />
              </p>
              {reduced ? (
                <h1 className="font-display text-[clamp(2.75rem,7.5vw,5.75rem)] leading-[0.98] tracking-[-0.01em]">{l.title}</h1>
              ) : (
                <SplitText
                  key={lang}
                  tag="h1"
                  text={l.title}
                  splitType="words"
                  effect="rise"
                  delay={15}
                  duration={0.4}
                  trigger="load"
                  textAlign="left"
                  className="font-display text-[clamp(2.75rem,7.5vw,5.75rem)] leading-[0.98] tracking-[-0.01em] pb-[0.14em] -mb-[0.14em]"
                />
              )}
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">{l.lead}</p>
              <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a href={editorPath(lang)} className="btn-primary px-6 py-3.5 text-base" data-testid="start">
                  {cta}
                  <ArrowRight className="size-5" aria-hidden />
                </a>
                <a href={`${editorPath(lang)}?import`} className="btn-outline px-5 py-3.5 text-base" data-testid="import-start">
                  <FileUp className="size-5" aria-hidden />
                  {l.importCta}
                </a>
                <span className="basis-full text-sm text-muted">{l.ctaHint}</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[22rem] text-[13px] sm:text-[15px] lg:max-w-none lg:text-[13px] xl:text-[15px]">
              <div className="rotate-[1.5deg] transition-transform duration-500 hover:rotate-0">
                <Specimen lang={lang} />
              </div>
            </div>
          </div>
        </section>

        {/* Promises */}
        <section className="border-t border-line" aria-labelledby="promises">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <h2 id="promises" className="max-w-2xl font-display text-4xl leading-tight sm:text-5xl">
              {l.promisesTitle}
            </h2>
            <ol className="mt-12 border-t border-ink">
              {l.promises.map((p, i) => (
                <li key={p.title} className="border-b border-line">
                  <Reveal delay={i * 0.05} className="grid gap-3 py-8 md:grid-cols-[6rem_minmax(0,18rem)_minmax(0,1fr)] md:gap-10 md:py-10">
                    <span className="font-display text-5xl leading-none text-accent-text tabular-nums" aria-hidden>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-xl font-semibold leading-snug">{p.title}</h3>
                    <p className="max-w-prose leading-relaxed text-muted">{p.body}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* How it works */}
        <section className="bg-surface" aria-labelledby="how">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:py-28">
            <h2 id="how" className="font-display text-4xl leading-tight sm:text-5xl lg:sticky lg:top-10 lg:self-start">
              {l.howTitle}
            </h2>
            <ol className="space-y-8">
              {l.how.map((step, i) => (
                <li key={step}>
                  <Reveal delay={i * 0.05} className="flex gap-5">
                    <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-ink text-sm font-semibold tabular-nums" aria-hidden>
                      {i + 1}
                    </span>
                    <p className="text-lg leading-relaxed">{step}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ATS */}
        <section className="bg-ink text-bg dark:border-y dark:border-line dark:bg-surface dark:text-ink" aria-labelledby="ats">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <Reveal>
              <h2 id="ats" className="max-w-3xl font-display text-4xl leading-tight sm:text-5xl">
                {l.atsTitle}
              </h2>
            </Reveal>
            <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-14">
              <Reveal>
                <p className="text-lg leading-relaxed">{l.atsBody}</p>
              </Reveal>
              <Reveal delay={0.08}>
                <p className="border-l-2 border-[var(--accent)] pl-5 text-lg leading-relaxed opacity-80">{l.atsLimits}</p>
                <a href={checkPath(lang)} className="mt-6 inline-flex items-center gap-1.5 pl-5 font-semibold underline underline-offset-4">
                  {l.checkLink}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              </Reveal>
            </div>
          </div>
        </section>

        {guides.length ? (
          <section className="border-t border-line" aria-labelledby="guides">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
              <h2 id="guides" className="font-display text-4xl leading-tight sm:text-5xl">
                {t.site.guides}
              </h2>
              <p className="mt-4 max-w-xl text-muted">{t.site.guidesIntro}</p>
              <ul className="mt-8 grid gap-4 md:grid-cols-3">
                {guides.map((g) => (
                  <li key={g.id}>
                    <a href={g.path} className="block h-full rounded-xl border border-line bg-surface p-6 hover:border-ink">
                      <span className="text-lg font-semibold">{g.h1}</span>
                      <span className="mt-2 block text-sm leading-relaxed text-muted">{g.description}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {/* Final call */}
        <section className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 lg:py-32">
          <Reveal>
            <h2 className="font-display text-5xl leading-none sm:text-7xl">{l.finalTitle}</h2>
            <p className="mx-auto mt-5 max-w-md text-muted">{l.finalBody}</p>
            <a href={editorPath(lang)} className="btn-primary mt-9 px-6 py-3.5 text-base">
              {cta}
              <ArrowRight className="size-5" aria-hidden />
            </a>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between">
          <Logo />
          <p>
            {l.footerMadeBy}{' '}
            <a className="font-medium text-ink underline-offset-2 hover:underline" href={AUTHORS[0].url} target="_blank" rel="noopener noreferrer">
              {AUTHORS[0].name}
            </a>{' '}
            {l.footerAnd}{' '}
            <a className="font-medium text-ink underline-offset-2 hover:underline" href={AUTHORS[1].url} target="_blank" rel="noopener noreferrer">
              {AUTHORS[1].name}
            </a>
            . {l.footerLicense}. {l.footerPrivacy}{' '}
            <a className="underline-offset-2 hover:underline" href={privacyPath(lang)}>
              {l.privacyLink}
            </a>
            .{' '}
            <a className="underline-offset-2 hover:underline" href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">
              {l.geonames}
            </a>
            .
          </p>
          <a href={REPO_URL} className="inline-flex items-center gap-1 font-medium text-ink underline-offset-2 hover:underline" target="_blank" rel="noopener noreferrer">
            {l.footerSource}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
      </footer>
    </div>
  );
}
