import { AlertTriangle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { runChecks, type Check, type StepId } from '../../cv/checks';
import type { CV } from '../../cv/types';
import { useI18n } from '../../i18n';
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

export function ReviewStep({
  cv,
  pageCount,
  goTo,
}: {
  cv: CV;
  pageCount: number | null;
  goTo: (step: StepId) => void;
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
        {c.step !== 'review' && (
          <button type="button" className="btn-ghost shrink-0 self-start px-3 text-accent-text" onClick={() => goTo(c.step)}>
            {t.review.goTo}: {t.steps[c.step]}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        )}
      </li>
    );
  };

  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.review} intro={t.sections.reviewIntro} />
      <p className="mb-6 text-sm tabular-nums text-muted">{t.review.stats(countWords(cv), pageCount)}</p>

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
