import { ArrowLeft, ArrowRight, Check, ChevronDown, Cloud, CloudOff, Eye, Loader2, PencilLine, Redo2, Sparkles, TriangleAlert, Undo2, X } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { AccountView } from '../account/AccountUi';
import type { AccountState } from '../account/client';
import { SYNCED } from '../account/gate';
import { forgetOnDevice, readSync, relink, syncStatus, type SyncEntry } from '../account/syncState';
import { useAccount } from '../account/useAccount';
import { STEPS, glyphChecks, type StepId } from '../cv/checks';
import { defaultDesign, followInterfaceLanguage, hasContent, newId, sectionOrder } from '../cv/defaults';
import { safeDesign, tighterDesigns, wordFont } from '../cv/design';
import { CV_HEADINGS } from '../cv/format';
import { exampleCV } from '../cv/example';
import { exampleLeftovers, hasOwnContent, removeExampleContent, type ExampleField } from '../cv/exampleTracking';
import { FocusContext, fieldSelector, type FocusRequest } from './focus';
import { parseCVJson, toCVFile } from '../cv/schema';
import {
  addImportedCV,
  clearSavedCV,
  loadCV,
  loadJobAd,
  loadLibrary,
  readRawCV,
  removeSavedCV,
  saveCV,
  saveJobAd,
  saveLibrary,
  setFlushHook,
  writeRawCV,
  type CvMeta,
  type JobAd,
  type Library,
} from '../cv/storage';
import type { CV, Lang, Paper } from '../cv/types';
import { REPO_URL } from '../config';
import { LangToggle, Logo, ThemeToggle } from '../components/ui/Controls';
import { useI18n } from '../i18n';
import type { ThemePref } from '../prefs';
import { pdfFileName } from '../pdf/fileName';
import { guideById } from '../site/guides';
import { homePath } from '../site/routes';
import { countPdfPages } from '../pdf/pageCount';
import { loadRenderer, usePdf } from './usePdf';
import { DownloadButton, type DownloadFormat } from './DownloadButton';
import { ConfirmDialog, type ConfirmRequest } from './ConfirmDialog';
import { ImportDialog } from './ImportDialog';
import { DataMenu } from './DataMenu';
import { ColorPopover, type ColorPick } from './ColorPopover';
import { LibraryDialog, type LibraryAccount, type LibraryItem } from './LibraryDialog';
import { Preview, type PickTargets } from './Preview';
import { Toast, type ToastData } from './Toast';
import { WelcomeDialog, type WelcomeAnswers } from './WelcomeDialog';
import { CvFontContext, CvLangContext } from './cvLang';
import { DesignStep } from './steps/DesignStep';
import { SectionsStep } from './steps/SectionsStep';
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
    case 'sections':
    case 'design':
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
  // "#education"; links from before the editor had its own address use "#/editor/education".
  const name = /^#(?:\/editor\/)?([a-z]+)$/.exec(window.location.hash)?.[1];
  return STEPS.find((s) => s === name) ?? 'contact';
}

type CloudStatus = 'device' | 'synced' | 'pending' | 'offline' | 'conflict' | 'expired' | 'failed';

/** Where the open CV is saved, shown only to people who use an account. */
function CloudIndicator({ status }: { status: CloudStatus }) {
  const { t } = useI18n();
  const Icon = status === 'conflict' || status === 'failed' ? TriangleAlert : status === 'offline' || status === 'expired' || status === 'device' ? CloudOff : status === 'pending' ? Loader2 : Cloud;
  return (
    <span
      role="status"
      data-testid="cloud-status"
      data-status={status}
      title={t.account.top[status]}
      className={`inline-flex items-center gap-1.5 text-xs ${status === 'conflict' ? 'text-danger' : 'text-muted'}`}
    >
      <Icon className={`size-3.5 ${status === 'pending' ? 'motion-safe:animate-spin' : ''}`} aria-hidden />
      <span className="max-xl:sr-only">{t.account.top[status]}</span>
    </span>
  );
}

// The account's dialogs come with the account code, only for people who use one.
const AccountUi = lazy(() => import('../account/AccountUi'));

/** The Word library is only downloaded when someone asks for a Word file. */
const loadWord = () => import('../word/exportDocx');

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

/** What the open CV needs from the library around it. */
interface LibraryApi {
  meta: CvMeta | undefined;
  items: (live: CV) => LibraryItem[];
  open: (id: string) => void;
  create: () => void;
  duplicate: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  markWelcomed: () => void;
  /** Opens "Import my old CV"; while it is open, the welcome questions wait. */
  openImport: () => void;
  importing: boolean;
  /** The open CV registers a function that saves pending changes before switching. */
  registerFlush: (flush: () => void) => void;
  /** The optional account: undefined when the site was built without one. */
  account: LibraryAccount | undefined;
  accountState: AccountState | null;
  openConflict: (id: string) => void;
}

function CvEditor({ theme, setTheme, id, library }: { theme: ThemePref; setTheme: (t: ThemePref) => void; id: string; library: LibraryApi }) {
  const { t, lang } = useI18n();
  const { state, dispatch, status, canUndo, canRedo } = useCv(id, lang);
  const { cv } = state;
  const [step, setStep] = useState<StepId>(stepFromHash);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const pdf = usePdf(cv);
  const pageCount = pdf.pageCount;
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [downloading, setDownloading] = useState<DownloadFormat | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const stepChanged = useRef(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [refocus, setRefocus] = useState(0);
  const leftovers = useMemo(() => exampleLeftovers(cv), [cv]);
  const toastId = useRef(0);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [colorPick, setColorPick] = useState<ColorPick | null>(null);
  const [fitting, setFitting] = useState(false);
  const [jobAd, setJobAd] = useState<JobAd | null>(() => loadJobAd(id));
  const [jobOpen, setJobOpen] = useState(false);
  const [jobSaveFailed, setJobSaveFailed] = useState(false);
  const cvRef = useRef(cv);
  const statusRef = useRef(status);
  useEffect(() => {
    cvRef.current = cv;
    statusRef.current = status;
    // Only a pending change is saved, so opening another CV does not touch this one's date.
    library.registerFlush(() => statusRef.current === 'saving' && saveCV(id, cvRef.current));
  });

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
  }, [step, focusRequest, refocus]);

  // The step lives in the address (/en/editor#education), so reload and the Back button work.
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
    if (s !== stepFromHash()) window.location.hash = `#${s}`;
    setStep(s);
  };
  // From the preview to the Design step, for its colour controls. That step may be open already, so ask for the focus as well.
  const openDesign = () => {
    goTo('design');
    setRefocus((n) => n + 1);
  };
  const goToField = (f: ExampleField) => goTo(f.step, { section: f.section, entryId: f.entryId, field: f.field });
  const index = STEPS.indexOf(step);

  // Warn, never block: the user can always download anyway.
  const download = (format: DownloadFormat) => {
    // Word shows every character with the reader's own fonts; only the PDF can miss some.
    const next = format === 'pdf' ? checkGlyphs : () => void startDownload('word');
    if (leftovers.length === 0) return next();
    setConfirm({
      title: t.editor.confirmExampleDownloadTitle,
      body: t.editor.confirmExampleDownloadBody(leftovers.length),
      confirmLabel: t.editor.downloadAnyway,
      cancelLabel: t.editor.reviewFirst,
      onCancel: () => goTo('review'),
      onConfirm: next,
    });
  };

  const checkGlyphs = () => {
    const missing = glyphChecks(cv).length;
    if (missing === 0) return void startDownload('pdf');
    setConfirm({
      title: t.editor.confirmGlyphsTitle,
      body: t.editor.confirmGlyphsBody(missing),
      confirmLabel: t.editor.downloadAnyway,
      cancelLabel: t.editor.seeInReview,
      onCancel: () => goTo('review'),
      onConfirm: () => void startDownload('pdf'),
    });
  };

  // Only reads the CV: a failure leaves it exactly as it was.
  const startDownload = async (format: DownloadFormat) => {
    setDownloading(format);
    const word = format === 'word';
    try {
      if (word) {
        const { renderCvDocx } = await loadWord();
        downloadBlob(await renderCvDocx(cv), pdfFileName(cv).replace(/\.pdf$/, '.docx'));
      } else {
        const { renderCvPdf } = await loadRenderer();
        downloadBlob(await renderCvPdf(cv), pdfFileName(cv));
      }
      if (hasContent(cv)) {
        showToast({ message: (m) => (word ? m.editor.downloadedWord : m.editor.downloaded), link: { label: (m) => m.editor.starLink, href: REPO_URL }, duration: 10000 });
      } else {
        showToast({ message: (m) => (word ? m.editor.downloadedEmptyWord : m.editor.downloadedEmpty) });
      }
    } catch {
      showToast({ message: (m) => (word ? m.editor.downloadWordFailed : m.editor.downloadFailed), tone: 'error' });
    } finally {
      setDownloading(null);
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

  // The job ad is saved on every change, apart from the CV: it never reaches the PDF, the Word file or the export.
  const updateJobAd = (ad: JobAd | null) => {
    setJobAd(ad);
    setJobSaveFailed(!saveJobAd(id, ad));
  };
  const deleteJobAd = () => {
    const previous = jobAd;
    updateJobAd(null);
    showToast({ message: (m) => m.job.deleted, action: { label: (m) => m.editor.undo, onClick: () => updateJobAd(previous) }, duration: 15000 });
  };
  // Adding a skill is always the user's choice, and one step that "Undo" takes back.
  const addSkill = (name: string) => {
    dispatch({ type: 'add', section: 'skills', init: { name } });
    showToast({
      message: (m) => m.job.added(name),
      action: { label: (m) => m.editor.undo, onClick: () => dispatch({ type: 'undo' }) },
      duration: 15000,
      revision: state.revision + 1,
    });
  };

  // Only this device: a copy saved to the account stays there, and this CV is no longer linked to it.
  const clearData = () =>
    setConfirm({
      title: t.editor.confirmClearTitle,
      body: readSync()?.cvs[id] ? t.editor.confirmClearAccount : t.editor.confirmClearBody,
      confirmLabel: t.editor.confirmClearOk,
      danger: true,
      onConfirm: () => {
        forgetOnDevice(id);
        dispatch({ type: 'clear' });
        clearSavedCV(id);
        setJobAd(null);
        showToast({ message: (m) => m.editor.cleared });
      },
    });

  // Tries tighter spacing, sizes and margins until the CV fits on one page. Content is untouched.
  const fitToOnePage = async () => {
    if (pageCount === 1) return showToast({ message: (m) => m.design.alreadyFits });
    setFitting(true);
    try {
      const { renderCvPdf } = await loadRenderer();
      let last = cv.design;
      let pages = pageCount ?? 0;
      for (const design of tighterDesigns(safeDesign(cv.design))) {
        last = design;
        const blob = await renderCvPdf({ ...cv, design });
        pages = countPdfPages(new Uint8Array(await blob.arrayBuffer()));
        if (pages <= 1) break;
      }
      dispatch({ type: 'design', patch: last });
      const result = pages;
      showToast(
        result <= 1
          ? { message: (m) => m.design.fitted, action: { label: (m) => m.editor.undo, onClick: () => dispatch({ type: 'undo' }) }, duration: 10000 }
          : { message: (m) => m.design.fitFailed(result), duration: 10000 },
      );
    } catch {
      showToast({ message: (m) => m.editor.previewError, tone: 'error' });
    } finally {
      setFitting(false);
    }
  };

  const resetDesign = () => {
    dispatch({ type: 'design', patch: defaultDesign() });
    showToast({ message: (m) => m.design.resetDone, action: { label: (m) => m.editor.undo, onClick: () => dispatch({ type: 'undo' }) }, duration: 10000 });
  };

  const showWelcome = library.meta?.welcomed === false && !hasContent(cv) && !library.importing;
  const finishWelcome = (answers: WelcomeAnswers | null) => {
    library.markWelcomed();
    if (!answers) return;
    const { cvLanguage, ...contact } = answers;
    dispatch({ type: 'settings', patch: { cvLanguage, cvLanguageChosen: true } });
    for (const [field, value] of Object.entries(contact) as Array<[keyof typeof contact, string]>) {
      if (value.trim()) dispatch({ type: 'contact', field, value: value.trim() });
    }
  };

  // Section titles as they appear in the PDF, to make them clickable in the preview.
  const pickTargets: PickTargets = useMemo(() => {
    const h = CV_HEADINGS[cv.settings.cvLanguage];
    const d = safeDesign(cv.design);
    const headings = sectionOrder(cv).map((sid) =>
      sid.startsWith('custom:') ? cv.customSections.find((x) => `custom:${x.id}` === sid)?.title.trim() || h.other : h[sid as keyof typeof h],
    );
    return { name: cv.contact.fullName.trim().replace(/\s+/g, ' '), headings, nameSize: d.nameSize, headingSize: d.headingSize, margin: d.margin };
  }, [cv]);
  const onPick = useCallback((target: ColorPick['target'], at: { x: number; y: number }) => setColorPick({ target, ...at }), []);
  const closePick = useCallback(() => setColorPick(null), []);
  const cvTitle = library.meta?.name || cv.contact.fullName.trim() || t.library.untitled;

  // Recomputed after each save and each sync, not on every keystroke.
  const accountState = library.accountState;
  const metaName = library.meta?.name ?? '';
  const cloud = useMemo((): CloudStatus | null => {
    if (!accountState || accountState.phase === 'starting' || accountState.phase === 'signedOut') return null;
    if (accountState.phase === 'expired') return 'expired';
    const s = syncStatus(readSync(), id, metaName);
    if (s !== 'pending') return s;
    return accountState.offline ? 'offline' : accountState.failed ? 'failed' : 'pending';
    // `status` changes when this browser saved the CV, which may change its sync status.
  }, [accountState, id, metaName, status]); // eslint-disable-line react-hooks/exhaustive-deps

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
          <a href={homePath(lang)} className="rounded-md" aria-label={`${t.appName} – ${t.nav.home}`}>
            <Logo compact />
          </a>
          <button
            type="button"
            className="btn-ghost ml-1 h-9 min-w-0 max-w-[11rem] gap-1 px-2 text-sm sm:max-w-[16rem]"
            onClick={() => setLibraryOpen(true)}
            aria-haspopup="dialog"
            data-testid="library-button"
            title={t.library.title}
          >
            <span className="sr-only">{t.library.title}: </span>
            <span className="truncate font-medium text-ink">{cvTitle}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden />
          </button>
          <div className="flex items-center gap-3">
            {/* On a phone, the account's status takes the place of "Saved", to keep room for the CV name. */}
            <span className={cloud ? 'max-sm:hidden' : ''}>
              <SaveIndicator status={status} />
            </span>
            {cloud ? <CloudIndicator status={cloud} /> : null}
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
            <DownloadButton onDownload={download} busy={downloading} wordFont={wordFont(cv.design.font)} compact testId="download" />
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

      {cloud === 'conflict' && (
        <div className="border-b border-line bg-warn-soft px-3 py-2 sm:px-5" data-testid="conflict-banner">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <span className="inline-flex items-center gap-2 text-ink">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              {t.account.conflictBanner}
            </span>
            <button type="button" className="font-semibold text-ink underline underline-offset-2" onClick={() => library.openConflict(id)}>
              {t.account.chooseVersion}
            </button>
          </div>
        </div>
      )}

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
          <CvLangContext.Provider value={cv.settings.cvLanguage}>
          <CvFontContext.Provider value={cv.design.font}>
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
          {step === 'sections' && <SectionsStep {...stepProps} />}
          {step === 'design' && <DesignStep {...stepProps} onFit={() => void fitToOnePage()} fitting={fitting} onReset={resetDesign} />}
          {step === 'review' && (
            <ReviewStep
              cv={cv}
              pageCount={pageCount}
              pageStatus={pdf.status}
              goTo={goTo}
              leftovers={leftovers}
              goToField={goToField}
              onDeleteEntry={(section, id) => dispatch({ type: 'remove', section, id })}
              job={{ ad: jobAd, open: jobOpen, setOpen: setJobOpen, saveFailed: jobSaveFailed, onChange: updateJobAd, onDelete: deleteJobAd, onAddSkill: addSkill }}
            />
          )}
          </FocusContext.Provider>
          </CvFontContext.Provider>
          </CvLangContext.Provider>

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
              <DownloadButton onDownload={download} busy={downloading} wordFont={wordFont(cv.design.font)} up testId="download-bottom" />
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
              {pageCount ? <span data-testid="page-total">{t.editor.pages(pageCount)}</span> : null}
            </span>
          </div>
          <div className="px-4 pb-32 pt-6 sm:px-8 lg:pb-10">
            <p className="mb-3 text-center text-xs text-muted max-lg:hidden">
              {t.editor.previewClickHint}{' '}
              <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={openDesign}>
                {t.editor.previewClickHintDesign}
              </button>
            </p>
            <Preview blob={pdf.blob} status={pdf.status} empty={!hasContent(cv)} targets={pickTargets} onPick={onPick} />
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
      {colorPick ? (
        <ColorPopover
          pick={colorPick}
          design={cv.design}
          dispatch={dispatch}
          onClose={closePick}
          onOpenDesign={() => {
            setColorPick(null);
            openDesign();
          }}
        />
      ) : null}
      <LibraryDialog
        open={libraryOpen}
        items={library.items(cv)}
        activeId={id}
        onClose={() => setLibraryOpen(false)}
        onOpen={(other) => {
          setLibraryOpen(false);
          if (other !== id) library.open(other);
        }}
        onCreate={() => {
          setLibraryOpen(false);
          library.create();
        }}
        onDuplicate={library.duplicate}
        onRename={library.rename}
        onDelete={library.remove}
        onImport={() => {
          setLibraryOpen(false);
          library.openImport();
        }}
        account={
          library.account && {
            ...library.account,
            onOpenAccount: () => {
              setLibraryOpen(false);
              library.account!.onOpenAccount();
            },
            onConflict: (cvId) => {
              setLibraryOpen(false);
              library.account!.onConflict(cvId);
            },
          }
        }
      />
      {showWelcome ? <WelcomeDialog onDone={finishWelcome} onImport={library.openImport} /> : null}
    </div>
  );
}

/** First visit: a library with one new CV, still to be welcomed. */
function initialLibrary(): Library {
  const library = loadLibrary();
  if (library.cvs.length === 0) {
    library.cvs.push({ id: library.active, name: '', updatedAt: 0, welcomed: false });
    saveLibrary(library);
  }
  return library;
}

/**
 * "?example=cv-ats", from a guide: the guide's example opens as a new CV, and the address is
 * cleaned so a reload does not add it again. A first visit's still-empty CV is reused.
 */
function withRequestedExample(library: Library): Library {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('example')) return library;
  const guide = guideById(params.get('example'));
  params.delete('example');
  const query = params.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
  if (!guide) return library;
  const first = library.cvs.length === 1 ? library.cvs[0]! : null;
  const reuse = first && !first.welcomed && !hasContent(loadCV(first.id)) ? first.id : null;
  const id = reuse ?? newId();
  if (!saveCV(id, guide.example())) return library;
  const updated = loadLibrary();
  updated.active = id;
  for (const meta of updated.cvs) if (meta.id === id) meta.welcomed = true;
  saveLibrary(updated);
  return updated;
}

/** "?import", from the home pages: the editor opens with "Import my old CV". */
const requestedImport = () => new URLSearchParams(window.location.search).has('import');

interface Deleted {
  meta: CvMeta;
  raw: string | null;
  jobAd: JobAd | null;
  /** Its link to the account, restored with it. */
  sync: SyncEntry | null;
  index: number;
  wasActive: boolean;
}

/** Several CVs: keeps the list, opens one at a time and handles create, rename, duplicate and delete. */
export default function Editor({ theme, setTheme }: { theme: ThemePref; setTheme: (t: ThemePref) => void }) {
  const { t, lang } = useI18n();
  const [library, setLibrary] = useState<Library>(() => withRequestedExample(initialLibrary()));
  const [notice, setNotice] = useState<ToastData | null>(null);
  const [importing, setImporting] = useState(requestedImport);

  // The address is cleaned, so a reload does not open it again.
  useEffect(() => {
    if (!requestedImport()) return;
    const params = new URLSearchParams(window.location.search);
    params.delete('import');
    const query = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
  }, []);
  const flush = useRef<() => void>(() => {});
  const noticeId = useRef(0);
  const account = useAccount();
  const [accountView, setAccountView] = useState<AccountView | null>(null);
  const [opening, setOpening] = useState(false);
  // Raised when a sync changed the open CV, so the editor reopens it with the new version.
  const [reload, setReload] = useState(0);
  const activeRef = useRef(library.active);
  useEffect(() => {
    activeRef.current = library.active;
  });

  // The account code saves the editor's pending change before it reads or replaces a CV.
  useEffect(() => {
    setFlushHook(() => flush.current());
    return () => setFlushHook(() => {});
  }, []);

  useEffect(() => {
    // Rendered at once: the editor holding the old version is gone before anything else can happen.
    const onSynced = (e: Event) => {
      const changed = (e as CustomEvent<{ changed?: string[] }>).detail?.changed ?? [];
      const lib = loadLibrary();
      flushSync(() => {
        setLibrary({ ...lib, cvs: [...lib.cvs] });
        if (changed.includes(activeRef.current)) setReload((n) => n + 1);
      });
    };
    window.addEventListener(SYNCED, onSynced);
    return () => window.removeEventListener(SYNCED, onSynced);
  }, []);

  const signInError = account.state?.signInError;
  useEffect(() => {
    if (signInError) setNotice({ message: (m) => m.account.signInFailed, tone: 'error', duration: 10000, id: ++noticeId.current });
  }, [signInError]);

  // Always start from the stored index: saving a CV updates its date there.
  const update = (change: (lib: Library) => void) => {
    flush.current();
    const lib = loadLibrary();
    change(lib);
    saveLibrary(lib);
    setLibrary({ ...lib, cvs: [...lib.cvs] });
  };
  const notify = (data: Omit<ToastData, 'id'>) => setNotice({ ...data, id: ++noticeId.current });

  const titleOf = (meta: CvMeta, live?: CV) =>
    meta.name || (live ?? loadCV(meta.id, lang)).contact.fullName.trim() || t.library.untitled;

  const restore = (d: Deleted) =>
    update((lib) => {
      if (d.raw) writeRawCV(d.meta.id, d.raw);
      if (d.jobAd) saveJobAd(d.meta.id, d.jobAd);
      if (d.sync) relink(d.meta.id, d.sync);
      lib.cvs.splice(Math.min(d.index, lib.cvs.length), 0, d.meta);
      if (d.wasActive) lib.active = d.meta.id;
      // A CV created only because the last one was deleted is dropped again if still empty.
      lib.cvs = lib.cvs.filter((c) => c.id === d.meta.id || c.updatedAt > 0 || c.id === lib.active);
    });

  const api: LibraryApi = {
    meta: library.cvs.find((c) => c.id === library.active),
    items: (live) => library.cvs.map((meta) => ({ id: meta.id, title: titleOf(meta, meta.id === library.active ? live : undefined), updatedAt: meta.updatedAt })),
    open: (cvId) => update((lib) => void (lib.active = cvId)),
    create: () =>
      update((lib) => {
        const cvId = newId();
        lib.cvs.push({ id: cvId, name: '', updatedAt: 0, welcomed: false });
        lib.active = cvId;
        notify({ message: (m) => m.library.created });
      }),
    duplicate: (cvId) =>
      update((lib) => {
        const source = lib.cvs.find((c) => c.id === cvId);
        if (!source) return;
        const copy = newId();
        if (!saveCV(copy, loadCV(cvId, lang))) return notify({ message: (m) => m.editor.saveFailed, tone: 'error' });
        // A copy made to tailor the CV keeps the job ad it was compared with.
        const ad = loadJobAd(cvId);
        if (ad) saveJobAd(copy, ad);
        const index = lib.cvs.findIndex((c) => c.id === cvId);
        lib.cvs.splice(index + 1, 0, { id: copy, name: t.library.copyOf(titleOf(source)), updatedAt: Date.now(), welcomed: true });
        notify({ message: (m) => m.library.duplicated });
      }),
    rename: (cvId, name) =>
      update((lib) => {
        const meta = lib.cvs.find((c) => c.id === cvId);
        if (meta) meta.name = name;
      }),
    remove: (cvId) =>
      update((lib) => {
        const index = lib.cvs.findIndex((c) => c.id === cvId);
        if (index === -1) return;
        const meta = lib.cvs[index]!;
        // Deleted from this device only; a copy in the account stays there.
        const sync = forgetOnDevice(cvId);
        const deleted: Deleted = { meta, raw: readRawCV(cvId), jobAd: loadJobAd(cvId), sync, index, wasActive: lib.active === cvId };
        const title = titleOf(meta);
        removeSavedCV(cvId);
        lib.cvs.splice(index, 1);
        if (lib.cvs.length === 0) lib.cvs.push({ id: newId(), name: '', updatedAt: 0, welcomed: true });
        if (deleted.wasActive) lib.active = lib.cvs[Math.min(index, lib.cvs.length - 1)]!.id;
        notify({
          message: (m) => m.library.removed(title),
          action: { label: (m) => m.editor.undo, onClick: () => restore(deleted) },
          duration: 15000,
        });
      }),
    markWelcomed: () =>
      update((lib) => {
        const meta = lib.cvs.find((c) => c.id === lib.active);
        if (meta) meta.welcomed = true;
      }),
    openImport: () => setImporting(true),
    importing,
    registerFlush: (fn) => {
      flush.current = fn;
    },
    account: account.enabled ? libraryAccount() : undefined,
    accountState: account.state,
    openConflict: (cvId) => setAccountView({ kind: 'conflict', id: cvId }),
  };

  function libraryAccount(): LibraryAccount {
    const state = account.state;
    const signedIn = state?.phase === 'signedIn';
    return {
      signedIn,
      expired: state?.phase === 'expired' || (!state && Boolean(readSync())),
      email: state?.email ?? '',
      opening,
      offline: Boolean(state?.offline),
      status: (cvId) => {
        const meta = readSync();
        if (!meta) return null;
        return syncStatus(meta, cvId, library.cvs.find((c) => c.id === cvId)?.name ?? '');
      },
      onSignIn: () =>
        void (async () => {
          setOpening(true);
          const a = account.account ?? (await account.load());
          try {
            if (!a) throw new Error('unavailable');
            await a.signIn(lang);
          } catch {
            setOpening(false);
            notify({ message: (m) => m.account.loadFailed, tone: 'error', duration: 10000 });
          }
        })(),
      onOpenAccount: () => setAccountView({ kind: 'account' }),
      onLink: (cvId) => {
        flush.current();
        account.account?.link(cvId).catch(() => notify({ message: (m) => m.account.actionFailed, tone: 'error' }));
        // Shows "not synced yet" until the sync is done.
        setLibrary((lib) => ({ ...lib, cvs: [...lib.cvs] }));
      },
      onConflict: (cvId) => setAccountView({ kind: 'conflict', id: cvId }),
    };
  }

  const importCv = (cv: CV) => {
    setImporting(false);
    update((lib) => {
      if (addImportedCV(lib, cv)) notify({ message: (m) => m.import.created, duration: 10000 });
      else notify({ message: (m) => m.import.saveFailed, tone: 'error', duration: 10000 });
    });
  };

  return (
    <>
      <CvEditor key={`${library.active}:${reload}`} id={library.active} theme={theme} setTheme={setTheme} library={api} />
      <ImportDialog open={importing} onClose={() => setImporting(false)} onCreate={importCv} />
      <Toast toast={notice} onClose={() => setNotice(null)} />
      {account.account && account.state ? (
        <Suspense fallback={null}>
          <AccountUi
            account={account.account}
            state={account.state}
            view={accountView}
            setView={setAccountView}
            notify={notify}
            titleOf={(cvId) => {
              const meta = loadLibrary().cvs.find((c) => c.id === cvId);
              return meta ? titleOf(meta) : t.library.untitled;
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
