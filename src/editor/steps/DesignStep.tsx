import { Loader2, Maximize2, RotateCcw } from 'lucide-react';
import { FONTS, LIMITS, type LimitedField } from '../../cv/design';
import type { CV, FontId } from '../../cv/types';
import { useI18n } from '../../i18n';
import { ColorChooser } from '../ColorChooser';
import type { CvDispatch } from '../useCv';
import { StepHeader, SubHeader } from './common';

const SLIDERS: LimitedField[] = ['bodySize', 'nameSize', 'headingSize', 'spacing', 'margin'];

function format(field: LimitedField, value: number, lang: string): string {
  if (field === 'spacing') return `×${value.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  if (field === 'margin') return `${(value / 72 * 2.54).toLocaleString(lang, { maximumFractionDigits: 1 })} cm`;
  return `${value.toLocaleString(lang)} pt`;
}

/**
 * The same choices as clicking in the preview, reachable by keyboard and on phones, plus
 * font, sizes and spacing. "Fit to one page" and "Reset design" never touch the content.
 */
export function DesignStep({
  cv,
  dispatch,
  onFit,
  fitting,
  onReset,
}: {
  cv: CV;
  dispatch: CvDispatch;
  onFit: () => void;
  fitting: boolean;
  onReset: () => void;
}) {
  const { t, lang } = useI18n();
  const d = cv.design;
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.design} intro={t.design.intro} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={onFit} disabled={fitting} data-testid="fit-one-page">
          {fitting ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
          {fitting ? t.design.fitting : t.design.fit}
        </button>
        <button type="button" className="btn-outline" onClick={onReset}>
          <RotateCcw className="size-4" aria-hidden />
          {t.design.reset}
        </button>
      </div>

      <SubHeader title={t.design.colours} intro={t.editor.previewClickHint} />
      <div className="grid gap-6 sm:grid-cols-2">
        {(['name', 'headings', 'lines'] as const).map((target) => (
          <ColorChooser key={target} target={target} design={d} dispatch={dispatch} />
        ))}
      </div>

      <SubHeader title={t.design.font} />
      <div role="radiogroup" aria-label={t.design.font} className="grid gap-2 sm:grid-cols-2">
        {FONTS.map((f) => (
          <label
            key={f.id}
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)] ${
              d.font === f.id ? 'border-ink bg-sunken font-semibold text-ink' : 'border-line text-ink hover:border-ink'
            }`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="cv-font"
                value={f.id}
                checked={d.font === f.id}
                onChange={() => dispatch({ type: 'design', patch: { font: f.id as FontId } })}
                className="accent-[var(--accent)]"
              />
              {f.name}
            </span>
            {f.serif ? <span className="text-xs font-normal text-muted">{t.design.serif}</span> : null}
          </label>
        ))}
      </div>

      <SubHeader title={t.design.sizes} />
      <div className="grid gap-5 sm:grid-cols-2">
        {SLIDERS.map((field) => {
          const limit = LIMITS[field];
          return (
            <div key={field}>
              {/* Explicit ids: an <output> inside the label would take the label for itself. */}
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <label htmlFor={`design-${field}`} className="font-medium text-ink">
                  {t.design[field]}
                </label>
                <output htmlFor={`design-${field}`} className="tabular-nums text-muted">
                  {format(field, d[field], lang)}
                </output>
              </div>
              <input
                id={`design-${field}`}
                type="range"
                name={field}
                min={limit.min}
                max={limit.max}
                step={limit.step}
                value={d[field]}
                onChange={(e) => dispatch({ type: 'design', patch: { [field]: Number(e.target.value) } })}
                aria-valuetext={format(field, d[field], lang)}
                className="mt-2 block w-full accent-[var(--accent)]"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
