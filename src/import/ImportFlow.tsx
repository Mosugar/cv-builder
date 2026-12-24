import { ArrowRight, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CV } from '../cv/types';
import { useI18n } from '../i18n';
import { countWords, problems, readFile } from './read';
import { Review } from './Review';
import { sortLines, type Draft } from './sort';
import { ImportError, type Extracted, type ImportErrorCode, type Problem } from './types';

type State =
  | { step: 'reading' }
  | { step: 'error'; code: ImportErrorCode }
  | { step: 'read'; ex: Extracted; problems: Problem[]; words: number }
  | { step: 'review'; ex: Extracted; problems: Problem[]; words: number; draft: Draft };

/** Skills left empty while editing the list are dropped; nothing else is changed. */
function finish(cv: CV): CV {
  return { ...cv, skills: cv.skills.filter((s) => s.name.trim()).map((s) => ({ ...s, name: s.name.trim() })) };
}

/**
 * Imports one file: first what software reads in it, then the proposed fields to check, then a
 * new CV. Loaded only when a file is chosen; the file never leaves the browser.
 */
export default function ImportFlow({
  file,
  onCreate,
  onScratch,
  onReset,
}: {
  file: File;
  onCreate: (cv: CV) => void;
  onScratch: () => void;
  onReset: () => void;
}) {
  const { t } = useI18n();
  const m = t.import;
  const [state, setState] = useState<State>({ step: 'reading' });
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    readFile(file).then(
      (ex) => !cancelled && setState({ step: 'read', ex, problems: problems(ex), words: countWords(ex.raw) }),
      (e: unknown) => !cancelled && setState({ step: 'error', code: e instanceof ImportError ? e.code : 'damaged' }),
    );
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Each step moves focus to its heading, so keyboard and screen reader users follow along.
  useEffect(() => {
    if (state.step === 'reading') return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, [state.step]);

  if (state.step === 'reading') {
    return (
      <p role="status" className="flex items-center gap-2 py-10 text-muted">
        <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden />
        {m.reading}
      </p>
    );
  }

  if (state.step === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-line bg-warn-soft p-5" data-testid="import-error" data-code={state.code}>
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold text-ink focus:!outline-none">
          {m.failedTitle}
        </h2>
        <p className="mt-1 text-sm text-muted">{file.name}</p>
        <p className="mt-3 text-ink">{m.errors[state.code]}</p>
        <button type="button" className="btn-outline mt-4" onClick={onReset}>
          {m.tryAnother}
        </button>
      </div>
    );
  }

  if (state.step === 'review') {
    return (
      <section aria-labelledby="import-review-title">
        <h2 id="import-review-title" ref={heading} tabIndex={-1} className="font-display text-3xl leading-tight text-ink focus:!outline-none sm:text-4xl">
          {m.reviewTitle}
        </h2>
        <p className="mt-2 max-w-3xl text-muted">{m.reviewIntro}</p>
        <div className="mt-6">
          <Review
            draft={state.draft}
            setDraft={(draft) => setState({ ...state, draft })}
            lines={state.ex.lines}
            onBack={() => setState({ step: 'read', ex: state.ex, problems: state.problems, words: state.words })}
            onCreate={() => onCreate(finish(state.draft.cv))}
          />
        </div>
      </section>
    );
  }

  const { ex, words } = state;
  const noText = state.problems.some((p) => p.kind === 'noText');
  return (
    <section aria-labelledby="import-read-title">
      <h2 id="import-read-title" ref={heading} tabIndex={-1} className="font-display text-3xl leading-tight text-ink focus:!outline-none sm:text-4xl">
        {m.readTitle}
      </h2>
      <p className="mt-1 break-all text-sm text-muted">{file.name}</p>
      <p className="mt-4 text-2xl font-semibold text-ink" data-testid="word-count">
        {m.words(words)}{' '}
        {ex.kind === 'pdf' && words > 0 ? <span className="text-base font-normal text-muted">{m.pagesRead(ex.pages)}</span> : null}
      </p>

      {noText ? (
        <div className="mt-5 rounded-xl border border-line bg-warn-soft p-5" data-testid="no-text">
          <h3 className="text-lg font-semibold text-ink">{m.noTextTitle}</h3>
          <p className="mt-2 max-w-2xl text-ink">{m.noTextBody}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={onScratch}>
              {m.startScratch}
              <ArrowRight className="size-4" aria-hidden />
            </button>
            <button type="button" className="btn-outline" onClick={onReset}>
              {m.tryAnother}
            </button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="mt-6 text-lg font-semibold text-ink">{m.problemsTitle}</h3>
          {state.problems.length ? (
            <ul className="mt-2 space-y-3" data-testid="problems">
              {state.problems.map((p) => (
                <li key={p.kind} className="rounded-lg border border-line bg-warn-soft p-4" data-problem={p.kind}>
                  <p className="font-semibold text-ink">{p.kind === 'columns' ? m.columnsTitle : m.brokenTitle}</p>
                  <p className="mt-1 text-sm text-ink">{p.kind === 'columns' ? m.columnsBody : m.brokenBody}</p>
                  {p.kind === 'brokenLetters' ? (
                    <ul className="mt-2 space-y-1">
                      {p.examples.map((x) => (
                        <li key={x}>
                          <code className="rounded bg-surface px-1.5 py-0.5 text-[13px]">{x}</code>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted" data-testid="problems">
              {m.noProblems}
            </p>
          )}

          <h3 className="mt-6 text-lg font-semibold text-ink">{m.rawTitle}</h3>
          <p className="text-sm text-muted">{m.rawHint}</p>
          <pre
            tabIndex={0}
            aria-label={m.rawTitle}
            className="mt-2 max-h-[22rem] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-4 font-mono text-[13px] leading-relaxed text-ink"
            data-testid="raw-text"
          >
            {ex.raw.map((l) => l.replace(/\t/g, '    ')).join('\n')}
          </pre>
          <p className="mt-3 max-w-3xl text-[13px] text-muted">{m.notAts}</p>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <button type="button" className="btn-outline" onClick={onReset}>
              {m.tryAnother}
            </button>
            <button
              type="button"
              className="btn-primary px-5 py-2.5"
              data-testid="import-continue"
              onClick={() => setState({ ...state, step: 'review', draft: sortLines(ex.lines) })}
            >
              {m.continue}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
