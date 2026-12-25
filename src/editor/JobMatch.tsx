// "Compare with a job ad", loaded only when it is opened (with the word list it uses).
import { EyeOff, Plus, Trash2, X } from 'lucide-react';
import { useDeferredValue, useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import type { StepId } from '../cv/checks';
import { MAX_JOB_AD, type JobAd } from '../cv/storage';
import type { CV, ListSection } from '../cv/types';
import { useI18n } from '../i18n';
import type { Messages } from '../i18n/en';
import { compare, type Place, type TermResult, type WordResult } from '../match/compare';

export interface FieldTarget {
  step: StepId;
  section?: ListSection;
  entryId?: string;
  field: string;
}

interface Props {
  cv: CV;
  ad: JobAd | null;
  saveFailed: boolean;
  /** Set when the panel was just opened: the ad field then takes the focus. */
  focusToken: number;
  onChange: (ad: JobAd | null) => void;
  onDelete: () => void;
  onClose: () => void;
  onAddSkill: (name: string) => void;
  goToField: (target: FieldTarget) => void;
}

function placeLabel(t: Messages, p: Place): string {
  const areas: Record<Place['area'], string> = {
    headline: t.fields.headline,
    summary: t.steps.summary,
    experience: t.steps.experience,
    projects: t.sectionsInfo.projectsTitle,
    education: t.steps.education,
    courses: t.sections.coursesTitle,
    skills: t.steps.skills,
    languages: t.sections.languagesTitle,
    custom: p.sectionTitle?.trim() || t.layout.untitled,
  };
  const entry = p.area === 'headline' || p.area === 'summary' ? '' : p.entry.trim() || t.list.untitled;
  return [areas[p.area], entry].filter(Boolean).join(' › ') + (p.hidden ? ` (${t.job.hiddenSection})` : '');
}

const chip = 'rounded border border-line bg-surface px-2 py-0.5 text-left text-[13px] text-ink hover:border-ink';
const iconBtn = 'inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink';

export function JobMatch({ cv, ad, saveFailed, focusToken, onChange, onDelete, onClose, onAddSkill, goToField }: Props) {
  const { t } = useI18n();
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const text = ad?.text ?? '';
  const hidden = useMemo(() => new Set(ad?.hidden ?? []), [ad]);
  const deferred = useDeferredValue(text);
  const result = useMemo(() => compare(cv, deferred), [cv, deferred]);

  useEffect(() => {
    if (focusToken) area.current?.focus();
  }, [focusToken]);

  const setText = (value: string) => {
    const next = value.slice(0, MAX_JOB_AD);
    onChange(next || ad?.hidden.length ? { text: next, hidden: ad?.hidden ?? [] } : null);
  };
  const setHidden = (itemId: string, hide: boolean) =>
    onChange({ text, hidden: hide ? [...(ad?.hidden ?? []), itemId] : (ad?.hidden ?? []).filter((h) => h !== itemId) });

  const found = result.found.filter((r) => !hidden.has(r.id));
  const missing = result.missing.filter((r) => !hidden.has(r.id));
  const words = result.words.filter((w) => !hidden.has(w.id));
  const hiddenItems = [...result.found, ...result.missing, ...result.words].filter((r) => hidden.has(r.id));
  const hasTerms = result.found.length + result.missing.length > 0;

  const places = (label: string, list: Place[]) => (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {list.map((p) => {
        const where = placeLabel(t, p);
        return (
          <button
            key={`${p.entryId ?? p.area}-${p.field}`}
            type="button"
            className={chip}
            aria-label={t.job.goToLabel(label, where)}
            onClick={() => goToField({ step: p.step, section: p.section, entryId: p.entryId, field: p.field })}
          >
            {where}
          </button>
        );
      })}
    </div>
  );

  const addButton = (label: string) => (
    <button type="button" className="btn-outline mt-2 px-3 py-1.5 text-[13px]" aria-label={t.job.addLabel(label)} onClick={() => onAddSkill(label)}>
      <Plus className="size-3.5" aria-hidden />
      {t.job.add}
    </button>
  );

  const row = (item: TermResult | WordResult, body: ReactNode, meta: string) => (
    <li key={item.id} className="flex items-start justify-between gap-3 py-3" data-item={item.id}>
      <div className="min-w-0">
        <p className="font-medium text-ink">
          <bdi>{item.label}</bdi>
          {meta ? <span className="font-normal text-[13px] text-muted"> · {meta}</span> : null}
        </p>
        {body}
      </div>
      <button type="button" className={iconBtn} aria-label={t.job.hideLabel(item.label)} title={t.job.hideLabel(item.label)} onClick={() => setHidden(item.id, true)}>
        <EyeOff className="size-4" aria-hidden />
      </button>
    </li>
  );

  const termMeta = (r: TermResult) => [t.job.kinds[r.kind], r.count > 1 ? t.job.times(r.count) : ''].filter(Boolean).join(' · ');

  return (
    <section aria-labelledby={`${id}-title`} data-testid="job-match">
      <div className="flex items-start justify-between gap-3">
        <h3 id={`${id}-title`} className="font-display text-2xl text-ink">
          {t.job.title}
        </h3>
        <button type="button" className={iconBtn} aria-label={t.job.close} title={t.job.close} onClick={onClose} data-testid="job-close">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{t.job.intro}</p>

      <label htmlFor={`${id}-ad`} className="mt-4 block text-sm font-medium text-ink">
        {t.job.adLabel}
      </label>
      <p id={`${id}-hint`} className="mb-1.5 text-[13px] text-muted">
        {t.job.adHint}
      </p>
      <textarea
        ref={area}
        id={`${id}-ad`}
        className="field-input min-h-32 resize-y leading-relaxed"
        rows={8}
        value={text}
        placeholder={t.job.placeholder}
        onChange={(e) => setText(e.target.value)}
        aria-describedby={`${id}-hint`}
        data-testid="job-ad"
        spellCheck={false}
      />
      {text.length >= MAX_JOB_AD ? <p className="mt-1 text-[13px] text-muted">{t.job.tooLong(MAX_JOB_AD)}</p> : null}
      {saveFailed ? (
        <p className="mt-1 text-[13px] text-danger" role="alert">
          {t.job.saveFailed}
        </p>
      ) : null}
      {text ? (
        <button
          type="button"
          className="btn-ghost -ml-3 mt-1 text-danger"
          onClick={() => {
            onDelete();
            area.current?.focus();
          }}
          data-testid="job-delete"
        >
          <Trash2 className="size-4" aria-hidden />
          {t.job.delete}
        </button>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {deferred.trim() ? t.job.summary(found.length, missing.length) : ''}
      </p>

      {deferred.trim() ? (
        <div className="mt-6 space-y-8" data-testid="job-results">
          <p className="text-[13px] font-medium text-ink" data-testid="job-read-too">
            {t.job.readAdToo}
          </p>
          {!hasTerms ? <p className="text-sm text-muted">{t.job.nothing}</p> : null}

          {found.length > 0 && (
            <section aria-labelledby={`${id}-found`}>
              <h4 id={`${id}-found`} className="text-sm font-semibold text-ink">
                {t.job.foundTitle} ({found.length})
              </h4>
              <p className="mt-0.5 text-[13px] text-muted">{t.job.foundIntro}</p>
              <ul className="divide-y divide-line border-b border-line" data-testid="job-found">
                {found.map((r) => row(r, places(r.label, r.places), termMeta(r)))}
              </ul>
            </section>
          )}

          {hasTerms && (
            <section aria-labelledby={`${id}-missing`}>
              <h4 id={`${id}-missing`} className="text-sm font-semibold text-ink">
                {t.job.missingTitle} ({missing.length})
              </h4>
              {missing.length > 0 ? (
                <>
                  <p className="mt-0.5 text-[13px] text-muted">{t.job.missingIntro}</p>
                  <ul className="divide-y divide-line border-b border-line" data-testid="job-missing">
                    {missing.map((r) => row(r, addButton(r.label), termMeta(r)))}
                  </ul>
                </>
              ) : (
                <p className="mt-0.5 text-[13px] text-muted">{t.job.noneMissing}</p>
              )}
            </section>
          )}

          {words.length > 0 && (
            <section aria-labelledby={`${id}-words`}>
              <h4 id={`${id}-words`} className="text-sm font-semibold text-ink">
                {t.job.wordsTitle} ({words.length})
              </h4>
              <p className="mt-0.5 text-[13px] text-muted">{t.job.wordsIntro}</p>
              <ul className="divide-y divide-line border-b border-line" data-testid="job-words">
                {words.map((w) =>
                  row(
                    w,
                    w.places.length ? places(w.label, w.places) : (
                      <>
                        <p className="mt-0.5 text-[13px] text-muted">{t.job.notInCv}</p>
                        {addButton(w.label)}
                      </>
                    ),
                    w.tool ? t.job.unknownTool : t.job.times(w.count),
                  ),
                )}
              </ul>
            </section>
          )}

          {hiddenItems.length > 0 && (
            <details className="text-sm" data-testid="job-hidden">
              <summary className="cursor-pointer font-medium text-ink">{t.job.hiddenTitle(hiddenItems.length)}</summary>
              <ul className="mt-2 divide-y divide-line">
                {hiddenItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                    <bdi className="text-ink">{item.label}</bdi>
                    <button type="button" className="btn-ghost px-3 text-[13px]" aria-label={t.job.showLabel(item.label)} onClick={() => setHidden(item.id, false)}>
                      {t.job.show}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {result.negated.length > 0 && (
            <details className="text-sm" data-testid="job-negated">
              <summary className="cursor-pointer font-medium text-ink">{t.job.negatedTitle(result.negated.length)}</summary>
              <p className="mt-1 text-[13px] text-muted">{t.job.negatedIntro}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-muted">
                {result.negated.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </details>
          )}

          {result.ignored.length > 0 && (
            <details className="text-sm" data-testid="job-ignored">
              <summary className="cursor-pointer font-medium text-ink">{t.job.ignoredTitle(result.ignored.length)}</summary>
              <p className="mt-1 text-[13px] text-muted">{t.job.ignoredIntro}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-muted">
                {result.ignored.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </details>
          )}

          <p className="max-w-prose text-[13px] leading-relaxed text-muted">{t.job.limits}</p>
        </div>
      ) : null}
    </section>
  );
}
