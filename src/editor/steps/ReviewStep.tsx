import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { runChecks, type Check, type StepId } from '../../cv/checks';
import type { ExampleField } from '../../cv/exampleTracking';
import type { CV, ListSection } from '../../cv/types';
import { useI18n } from '../../i18n';
import type { Messages } from '../../i18n/en';
import type { PdfStatus } from '../usePdf';
import { StepHeader } from './common';

function countWords(cv: CV): number {
  const parts: string[] = [cv.summary, ...Object.values(cv.contact)];
  cv.experience.forEach((e) => parts.push(e.title, e.employer, e.city, e.description));
  cv.education.forEach((e) => parts.push(e.degree, e.school, e.city, e.description));
  cv.skills.forEach((s) => parts.push(s.name));
  cv.languages.forEach((l) => parts.push(l.name));
  cv.courses.forEach((c) => parts.push(c.name, c.institution, c.description));
  return parts.join(' ').split(/\s+/).filter(Boolean).length;
}

/** "Experience › Support Specialist › Employer", in the interface language. */
function exampleFieldLabel(t: Messages, f: ExampleField): string {
  const fields = t.fields as Record<string, string>;
  const names: Record<string, string> = {
    title: t.fields.jobTitle,
    name: f.section === 'skills' ? t.fields.skill : f.section === 'languages' ? t.fields.language : t.fields.course,
  };
  const area =
    f.section === 'courses' ? t.sections.coursesTitle : f.section === 'languages' ? t.sections.languagesTitle : t.steps[f.step];
  const field = names[f.field] ?? fields[f.field] ?? f.field;
  return [area, f.section && f.section !== 'skills' ? f.entryLabel || t.list.untitled : '', field].filter(Boolean).join(' › ');
}

export function ReviewStep({
  cv,
  pageCount,
  pageStatus,
  goTo,
  leftovers,
  goToField,
  onDeleteEntry,
}: {
  cv: CV;
  pageCount: number | null;
  pageStatus: PdfStatus;
  goTo: (step: StepId) => void;
  leftovers: ExampleField[];
  goToField: (f: ExampleField) => void;
  onDeleteEntry: (section: ListSection, id: string) => void;
}) {
  const { t } = useI18n();
  const checks = runChecks(cv, pageCount);
  const warnings = checks.filter((c) => c.severity === 'warning');
  const tips = checks.filter((c) => c.severity === 'tip');

  const item = (c: Check, i: number) => {
    const text = t.review.checks[c.id];
    return (
      <li key={`${c.id}-${c.entryId ?? i}`} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {text.title}
            {c.subject ? <span className="font-normal text-muted"> · {c.subject}</span> : null}
            {c.pages ? <span className="font-normal text-muted"> · {t.editor.pages(c.pages)}</span> : null}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted">{text.why}</p>
        </div>
        {c.id === 'emptyEntry' && c.section && c.entryId ? (
          <button
            type="button"
            className="btn-ghost shrink-0 self-start px-3 text-danger"
            onClick={() => onDeleteEntry(c.section!, c.entryId!)}
          >
            <Trash2 className="size-4" aria-hidden />
            {t.review.deleteEntry}
          </button>
        ) : c.step !== 'review' ? (
          <button
            type="button"
            className="btn-ghost shrink-0 self-start px-3 text-accent-text"
            onClick={() =>
              c.field ? goToField({ step: c.step, section: c.section, entryId: c.entryId, field: c.field }) : goTo(c.step)
            }
          >
            {t.review.goTo(t.steps[c.step])}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        ) : null}
      </li>
    );
  };

  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.review} intro={t.sections.reviewIntro} />
      <p className="mb-6 flex items-center gap-1.5 text-sm tabular-nums text-muted" data-testid="page-count" aria-live="polite">
        {t.review.stats(countWords(cv), pageCount)}
        {pageCount === null && pageStatus === 'pending' && (
          <>
            <span aria-hidden>·</span>
            <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
            {t.review.countingPages}
          </>
        )}
      </p>

      {leftovers.length > 0 && (
        <section aria-labelledby="example-left" className="mb-8 rounded-lg border border-line bg-warn-soft/60 p-4">
          <h3 id="example-left" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="size-4" aria-hidden />
            {t.review.exampleTitle} ({leftovers.length})
          </h3>
          <p className="mt-1 text-sm text-muted">{t.review.exampleWhy}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {leftovers.map((f) => (
              <li key={`${f.entryId ?? 'c'}-${f.field}`}>
                <button
                  type="button"
                  className="rounded-md border border-line bg-surface px-2.5 py-1 text-left text-[13px] text-ink hover:border-ink"
                  onClick={() => goToField(f)}
                >
                  {exampleFieldLabel(t, f)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {warnings.length === 0 ? (
        <p className="flex items-start gap-2.5 rounded-lg bg-surface p-4 text-ink" role="status">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent-text" aria-hidden />
          {t.review.allGood}
        </p>
      ) : (
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <AlertTriangle className="size-4 text-accent-text" aria-hidden />
            {t.review.warnings} ({warnings.length})
          </h3>
          <ul className="divide-y divide-line border-b border-line">{warnings.map(item)}</ul>
        </div>
      )}

      {tips.length > 0 && (
        <div className="mt-8">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Info className="size-4 text-muted" aria-hidden />
            {t.review.tips} ({tips.length})
          </h3>
          <ul className="divide-y divide-line border-b border-line">{tips.map(item)}</ul>
        </div>
      )}

      <p className="mt-8 max-w-prose text-[13px] leading-relaxed text-muted">{t.review.noScore}</p>
    </section>
  );
}
