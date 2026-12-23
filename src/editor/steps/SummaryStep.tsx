import type { CV } from '../../cv/types';
import { useI18n } from '../../i18n';
import { TextArea } from '../fields';
import type { CvDispatch } from '../useCv';
import { StepHeader, Tip } from './common';

export function SummaryStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t } = useI18n();
  const words = cv.summary.trim() ? cv.summary.trim().split(/\s+/).length : 0;
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.summary} intro={t.sections.summaryIntro} />
      <TextArea
        label={t.fields.summary}
        value={cv.summary}
        onChange={(value) => dispatch({ type: 'summary', value })}
        placeholder={t.fields.summaryPh}
        name="summary"
        rows={7}
      />
      <p className="mt-1.5 text-right text-[13px] tabular-nums text-muted" aria-live="polite">
        {t.review.stats(words, null)}
      </p>
      <Tip>{t.tips.summary}</Tip>
    </section>
  );
}
