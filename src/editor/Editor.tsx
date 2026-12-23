import { ArrowLeft, ArrowRight, Check, Download, Eye, Loader2, PencilLine, Redo2, Sparkles, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STEPS, type StepId } from '../cv/checks';
import { followInterfaceLanguage, hasContent } from '../cv/defaults';
import { exampleCV } from '../cv/example';
import { exampleLeftovers, hasOwnContent, removeExampleContent, type ExampleField } from '../cv/exampleTracking';
import { FocusContext, fieldSelector, type FocusRequest } from './focus';
import { parseCVJson, toCVFile } from '../cv/schema';
import { clearSavedCV } from '../cv/storage';
import type { CV, Lang, Paper } from '../cv/types';
import { REPO_URL } from '../config';
import { LangToggle, Logo, ThemeToggle } from '../components/ui/Controls';
import { useI18n } from '../i18n';
import type { ThemePref } from '../prefs';
import { pdfFileName } from '../pdf/fileName';
import { loadRenderer, usePdf } from './usePdf';
import { ConfirmDialog, type ConfirmRequest } from './ConfirmDialog';
import { DataMenu } from './DataMenu';
import { Preview } from './Preview';
import { Toast, type ToastData } from './Toast';
import { useCv, type SaveStatus } from './useCv';
import { ContactStep } from './steps/ContactStep';
import { EducationStep } from './steps/EducationStep';
import { ExperienceStep } from './steps/ExperienceStep';
import { ReviewStep } from './steps/ReviewStep';
import { SkillsStep } from './steps/SkillsStep';
import { SummaryStep } from './steps/SummaryStep';

function stepHasContent(cv: CV, step: StepId): boolean {
  switch (step) {
    case 'contact':
      return Boolean(cv.contact.fullName.trim() && (cv.contact.email.trim() || cv.contact.phone.trim()));
    case 'experience':
      return cv.experience.length > 0;
    case 'education':
      return cv.education.length > 0;
    case 'skills':
      return cv.skills.some((s) => s.name.trim());
    case 'summary':
      return cv.summary.trim().length > 0;
    case 'review':
      return false;
  }
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const { t } = useI18n();
  const label = status === 'saving' ? t.editor.saving : status === 'error' ? t.editor.saveFailed : t.editor.saved;
  return (
    <span
      role="status"
      data-testid="save-status"
      data-status={status}
      className={`inline-flex items-center gap-1.5 text-xs ${status === 'error' ? 'text-danger' : 'text-muted'}`}
    >
      {status === 'saving' ? (
        <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
      ) : status === 'saved' ? (
        <Check className="size-3.5" aria-hidden />
      ) : null}
      <span className="max-sm:sr-only">{label}</span>
    </span>
  );
}

function stepFromHash(): StepId {
  const name = /^#\/editor\/([a-z]+)/.exec(window.location.hash)?.[1];
  return STEPS.find((s) => s === name) ?? 'contact';
}

const shortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function Editor({ theme, setTheme }: { theme: ThemePref; setTheme: (t: ThemePref) => void }) {
  const { t, lang } = useI18n();
  const { state, dispatch, status, canUndo, canRedo } = useCv(lang);
  const { cv } = state;
  const [step, setStep] = useState<StepId>(stepFromHash);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const pdf = usePdf(cv);
  const pageCount = pdf.pageCount;
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [downloading, setDownloading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const stepChanged = useRef(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const leftovers = useMemo(() => exampleLeftovers(cv), [cv]);
  const toastId = useRef(0);

  const showToast = useCallback((data: Omit<ToastData, 'id'>) => {
    toastId.current += 1;
    setToast({ ...data, id: toastId.current });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  // An empty CV whose language was never picked follows the interface language.
  useEffect(() => {
    const next = followInterfaceLanguage(cv, lang);
    if (next) dispatch({ type: 'settings', patch: { cvLanguage: next.settings.cvLanguage }, transient: true });
  }, [cv, lang, dispatch]);

  const setCvLanguage = (value: Lang) => dispatch({ type: 'settings', patch: { cvLanguage: value, cvLanguageChosen: true } });

  // Offer "Undo" after each deletion. The notice closes as soon as anything else changes,
  // so its button can only ever undo that deletion.
  useEffect(() => {
    if (!state.lastDeleted) return;
    showToast({
      message: (m) => m.editor.deleted,
      action: { label: (m) => m.editor.undo, onClick: () => dispatch({ type: 'undo' }) },
      duration: 15000,
      revision: state.lastDeleted.revision,
    });
  }, [state.lastDeleted, showToast, dispatch, t]);
  const visibleToast = toast && (toast.revision === undefined || toast.revision === state.revision) ? toast : null;

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) undo and redo, except inside text fields,
  // where the browser's own text undo keeps working.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      dispatch({ type: key === 'y' || e.shiftKey ? 'redo' : 'undo' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch]);

  // Move focus to the new step's heading so keyboard and screen reader users follow along.
  useEffect(() => {
    document.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (!stepChanged.current) return;
    // A link from the review goes straight to the field; otherwise focus the step heading.
    const target = focusRequest ? document.querySelector<HTMLElement>(fieldSelector(focusRequest)) : null;
    if (target) {
      target.focus();
      target.scrollIntoView({ block: 'center' });
      return;
    }
    document.getElementById('step-title')?.focus({ preventScroll: true });
    document.getElementById('main')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [step, focusRequest]);

  // The step lives in the address (#/editor/education), so reload and the Back button work.
  useEffect(() => {
    const onHash = () => {
      stepChanged.current = true;
      setStep(stepFromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goTo = (s: StepId, focus: FocusRequest | null = null) => {
    stepChanged.current = true;
    setFocusRequest(focus);
    setView('edit');
    if (s !== stepFromHash()) window.location.hash = `#/editor/${s}`;
    setStep(s);
  };
  const goToField = (f: ExampleField) => goTo(f.step, { section: f.section, entryId: f.entryId, field: f.field });
  const index = STEPS.indexOf(step);

  const download = () => {
    if (leftovers.length === 0) return void startDownload();
    // Warn, never block: the user can always download anyway.
    setConfirm({
      title: t.editor.confirmExampleDownloadTitle,
      body: t.editor.confirmExampleDownloadBody(leftovers.length),
      confirmLabel: t.editor.downloadAnyway,
      cancelLabel: t.editor.reviewFirst,
      onCancel: () => goTo('review'),
      onConfirm: () => void startDownload(),
    });
  };

  const startDownload = async () => {
    setDownloading(true);
    try {
      const { renderCvPdf } = await loadRenderer();
      const blob = await renderCvPdf(cv);
      downloadBlob(blob, pdfFileName(cv));
      if (hasContent(cv)) {
        showToast({ message: (m) => m.editor.downloaded, link: { label: (m) => m.editor.starLink, href: REPO_URL }, duration: 10000 });
      } else {
        showToast({ message: (m) => m.editor.downloadedEmpty });
      }
    } catch {
      showToast({ message: (m) => m.editor.downloadFailed, tone: 'error' });
    } finally {
      setDownloading(false);
    }
  };

  const loadExample = () => {
    const apply = () => {
      // The example uses the interface language, unless the user already picked a CV language.
      dispatch({ type: 'replace', cv: exampleCV(cv.settings.cvLanguageChosen ? cv.settings.cvLanguage : lang) });
      showToast({ message: (m) => m.example.replacedNotice });
    };
    if (hasOwnContent(cv)) {
      setConfirm({
        title: t.editor.confirmExampleTitle,
        body: t.editor.confirmExampleBody,
        confirmLabel: t.editor.confirmExampleOk,
        danger: true,
        onConfirm: apply,
      });
    } else {
      apply();
    }
  };

  // Removes only what is still example content, as one undoable step.
  const removeExample = () => {
    dispatch({ type: 'replace', cv: removeExampleContent(cv) });
    showToast({
      message: (m) => m.example.removedNotice,
      action: { label: (m) => m.editor.undo, onClick: () => dispatch({ type: 'undo' }) },
      duration: 15000,
      revision: state.revision + 1,
    });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(toCVFile(cv), null, 2)], { type: 'application/json' });
    downloadBlob(blob, pdfFileName(cv).replace(/\.pdf$/, '.json'));
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseCVJson(await file.text());
    if (fileInput.current) fileInput.current.value = '';
    if (!result.ok) {
      showToast({ message: (m) => `${m.editor.importFailed} ${result.error}`, tone: 'error', duration: 10000 });
      return;
    }
    const apply = () => {
      dispatch({ type: 'replace', cv: result.cv });
      showToast({ message: (m) => m.editor.imported });
    };
    if (hasOwnContent(cv)) {
      setConfirm({
        title: t.editor.confirmImportTitle,
        body: t.editor.confirmImportBody,
        confirmLabel: t.editor.confirmImportOk,
        danger: true,
        onConfirm: apply,
      });
    } else apply();
  };

  const clearData = () =>
    setConfirm({
      title: t.editor.confirmClearTitle,
      body: t.editor.confirmClearBody,
      confirmLabel: t.editor.confirmClearOk,
      danger: true,
      onConfirm: () => {
        dispatch({ type: 'clear' });
        clearSavedCV();
        showToast({ message: (m) => m.editor.cleared });
      },
    });

  const stepProps = { cv, dispatch };
  const contactProps = { ...stepProps, setCvLanguage };

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <a href="#main" className="sr-only z-50 rounded bg-ink px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t.skipToContent}
      </a>

      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/80">
        <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-5">
          <a href="#/" className="rounded-md" aria-label={`${t.appName} – ${t.nav.home}`}>
            <Logo className="[&>span:last-child]:max-[420px]:hidden" />
          </a>
          <div className="ml-1">
            <SaveIndicator status={status} />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-2 md:flex">
              <LangToggle />
              <ThemeToggle theme={theme} setTheme={setTheme} />
            </div>
            <div className="flex items-center" role="group" aria-label={t.editor.history}>
              <button
                type="button"
                className="btn-ghost size-9 px-0"
                onClick={() => dispatch({ type: 'undo' })}
                disabled={!canUndo}
                aria-label={t.editor.undoChange}
                title={`${t.editor.undoChange} (${shortcut}Z)`}
                aria-keyshortcuts="Control+Z Meta+Z"
              >
                <Undo2 className="size-[18px]" aria-hidden />
              </button>
              <button
                type="button"
                className="btn-ghost size-9 px-0"
                onClick={() => dispatch({ type: 'redo' })}
                disabled={!canRedo}
                aria-label={t.editor.redoChange}
                title={`${t.editor.redoChange} (${shortcut}⇧Z)`}
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
              >
                <Redo2 className="size-[18px]" aria-hidden />
              </button>
            </div>
            <DataMenu
              onExport={exportJson}
              onImport={() => fileInput.current?.click()}
              onExample={loadExample}
              onClear={clearData}
              extra={
                <div className="flex items-center justify-between gap-2 md:hidden">
                  <LangToggle />
                  <ThemeToggle theme={theme} setTheme={setTheme} />
                </div>
              }
            />
            <button type="button" className="btn-primary px-3 sm:px-4" onClick={download} disabled={downloading} data-testid="download">
              {downloading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
              <span className="whitespace-nowrap max-sm:sr-only">{downloading ? t.editor.downloading : t.editor.download}</span>
              <span className="sm:hidden" aria-hidden>
                PDF
              </span>
            </button>
          </div>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="import-input"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </header>

      {leftovers.length > 0 && (
        <div className="border-b border-line bg-warn-soft px-3 py-2 sm:px-5" data-testid="example-banner">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <span className="inline-flex items-center gap-2 text-ink">
              <Sparkles className="size-4 shrink-0" aria-hidden />
              {t.editor.exampleBanner(leftovers.length)}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-2" onClick={removeExample}>
                <X className="size-3.5" aria-hidden />
                {t.editor.removeExample}
              </button>
              {step !== 'review' && (
                <button type="button" className="text-muted underline underline-offset-2 hover:text-ink" onClick={() => goTo('review')}>
                  {t.editor.seeExampleList}
                </button>
              )}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,38rem)_minmax(0,1fr)]">
        {/* Steps */}
        <nav aria-label={t.steps.nav} className={`${view === 'preview' ? 'max-lg:hidden' : ''} lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:border-r lg:border-line`}>
          <ol className="flex gap-1 overflow-x-auto px-3 py-3 [scrollbar-width:none] sm:px-5 lg:flex-col lg:gap-0.5 lg:px-3 lg:py-6">
            {STEPS.map((s, i) => {
              const current = s === step;
              const done = stepHasContent(cv, s);
              return (
                <li key={s} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => goTo(s)}
                    aria-current={current ? 'step' : undefined}
                    className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors lg:py-2 ${
                      current ? 'bg-ink text-bg' : 'text-muted hover:bg-sunken hover:text-ink'
                    }`}
                  >
                    <span
                      className={`font-display text-lg leading-none tabular-nums ${current ? 'text-[var(--accent)] dark:text-accent-ink' : ''}`}
                      aria-hidden
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium">{t.steps[s]}</span>
                    {done && !current ? (
                      <Check className="ml-auto size-3.5 text-accent-text" aria-hidden />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Form */}
        <main id="main" tabIndex={-1} className={`${view === 'preview' ? 'max-lg:hidden' : ''} px-4 pb-32 pt-4 focus:outline-none sm:px-8 lg:pb-16 lg:pt-10`}>
          <FocusContext.Provider value={focusRequest}>
          <p className="eyebrow mb-2">{t.steps.stepOf(index + 1, STEPS.length)}</p>
          {step === 'contact' && (
            <>
              <ContactStep {...contactProps} />
              {!hasContent(cv) && (
                <div className="mt-8 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-line p-4 text-sm text-muted">
                  <Sparkles className="size-4 text-accent-text" aria-hidden />
                  <button type="button" className="font-semibold text-accent-text underline underline-offset-2" onClick={loadExample} data-testid="try-example">
                    {t.editor.tryExample}
                  </button>
                </div>
              )}
            </>
          )}
          {step === 'experience' && <ExperienceStep {...stepProps} />}
          {step === 'education' && <EducationStep {...stepProps} />}
          {step === 'skills' && <SkillsStep {...stepProps} />}
          {step === 'summary' && <SummaryStep {...stepProps} />}
          {step === 'review' && (
            <ReviewStep
              cv={cv}
              pageCount={pageCount}
              pageStatus={pdf.status}
              goTo={goTo}
              leftovers={leftovers}
              goToField={goToField}
              onDeleteEntry={(section, id) => dispatch({ type: 'remove', section, id })}
            />
          )}
          </FocusContext.Provider>

          <div className="mt-12 flex items-center justify-between gap-3 border-t border-line pt-5">
            {index > 0 ? (
              <button type="button" className="btn-ghost -ml-3" onClick={() => goTo(STEPS[index - 1]!)}>
                <ArrowLeft className="size-4" aria-hidden />
                {t.steps.back}
              </button>
            ) : (
              <span />
            )}
            {index < STEPS.length - 1 ? (
              <button type="button" className="btn-outline" onClick={() => goTo(STEPS[index + 1]!)}>
                {t.steps.nextTo(t.steps[STEPS[index + 1]!])}
                <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={download} disabled={downloading}>
                <Download className="size-4" aria-hidden />
                {t.editor.download}
              </button>
            )}
          </div>
        </main>

        {/* Preview */}
        <aside
          aria-label={t.editor.preview}
          className={`${view === 'edit' ? 'max-lg:hidden' : ''} bg-sunken lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-l lg:border-line`}
        >
          <div className="sticky top-14 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-sunken/95 px-4 py-2.5 backdrop-blur lg:top-0">
            <label className="flex items-center gap-2 text-xs text-muted">
              {t.editor.cvLanguage}
              <select
                className="rounded-md border border-line bg-surface px-2 py-1 text-sm text-ink"
                value={cv.settings.cvLanguage}
                onChange={(e) => setCvLanguage(e.target.value as Lang)}
                data-testid="cv-language"
              >
                <option value="en">English</option>
                <option value="fr">Français</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-muted">
              {t.editor.paper}
              <select
                className="rounded-md border border-line bg-surface px-2 py-1 text-sm text-ink"
                value={cv.settings.paper}
                onChange={(e) => dispatch({ type: 'settings', patch: { paper: e.target.value as Paper } })}
                data-testid="paper"
              >
                <option value="A4">{t.editor.paperA4}</option>
                <option value="LETTER">{t.editor.paperLetter}</option>
              </select>
            </label>
            <span className="ml-auto flex items-center gap-2 text-xs tabular-nums text-muted">
              {leftovers.length > 0 && (
                <span className="rounded bg-warn-soft px-1.5 py-0.5 font-semibold text-ink">{t.editor.exampleBadge}</span>
              )}
              {pageCount ? t.editor.pages(pageCount) : null}
            </span>
          </div>
          <div className="px-4 pb-32 pt-6 sm:px-8 lg:pb-10">
            <Preview blob={pdf.blob} status={pdf.status} empty={!hasContent(cv)} />
          </div>
        </aside>
      </div>

      {/* Mobile Edit / Preview switch */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 p-2 backdrop-blur lg:hidden" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
        <div role="group" aria-label={`${t.editor.edit} / ${t.editor.preview}`} className="mx-auto grid max-w-sm grid-cols-2 rounded-lg bg-sunken p-1">
          {(['edit', 'preview'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                window.scrollTo({ top: 0 });
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold transition-colors ${
                view === v ? 'bg-surface text-ink shadow-sm' : 'text-muted'
              }`}
            >
              {v === 'edit' ? <PencilLine className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              {v === 'edit' ? t.editor.edit : t.editor.preview}
            </button>
          ))}
        </div>
      </div>

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      <Toast toast={visibleToast} onClose={closeToast} />
    </div>
  );
}
