import { useContext, useId, type ReactNode } from 'react';
import { MONTH_NAMES } from '../cv/format';
import { dateError, type FieldError } from '../cv/checks';
import type { PartialDate } from '../cv/types';
import { glyphSample, missingGlyphs } from '../cv/glyphs';
import { CvFontContext, CvLangContext } from './cvLang';
import { useI18n } from '../i18n';

function Message({ id, error }: { id: string; error: FieldError | null }) {
  const { t } = useI18n();
  return (
    <p id={id} className="mt-1 min-h-0 text-[13px] text-danger empty:hidden" role={error ? 'status' : undefined}>
      {error ? t.errors[error] : ''}
    </p>
  );
}

/** Says which characters the PDF cannot draw with the CV font; renders nothing otherwise. */
export function GlyphNote({ id, value }: { id: string; value: string }) {
  const { t } = useI18n();
  const font = useContext(CvFontContext);
  const missing = font ? missingGlyphs(value, font) : [];
  if (!missing.length) return null;
  return (
    <p id={id} className="mt-1 text-[13px] text-danger" role="status" data-testid="glyph-note">
      {t.glyphs.field}{' '}
      <bdi className="font-medium">{glyphSample(missing)}</bdi>
    </p>
  );
}

interface Common {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: FieldError | null;
  className?: string;
}

function Label({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: boolean }) {
  const { t } = useI18n();
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {label}
      {optional ? <span className="ml-1.5 font-normal text-muted">({t.fields.optional})</span> : null}
    </label>
  );
}

export function TextField({
  label,
  optional,
  hint,
  error = null,
  className = '',
  value,
  onChange,
  type = 'text',
  autoComplete,
  placeholder,
  inputMode,
  name,
}: Common & {
  value: string;
  onChange: (v: string) => void;
  type?: 'text' | 'email' | 'tel' | 'url';
  autoComplete?: string;
  placeholder?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'url' | 'numeric';
  name?: string;
}) {
  const id = useId();
  const cvLang = useContext(CvLangContext);
  const describedBy = [hint ? `${id}-hint` : '', `${id}-err`, `${id}-glyphs`].filter(Boolean).join(' ');
  return (
    <div className={className}>
      <Label htmlFor={id} label={label} optional={optional} />
      <input
        id={id}
        name={name}
        className="field-input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        spellCheck={type === 'text'}
        lang={type === 'text' ? cvLang : undefined}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
      <Message id={`${id}-err`} error={error} />
      <GlyphNote id={`${id}-glyphs`} value={value} />
    </div>
  );
}

export function TextArea({
  label,
  optional,
  hint,
  className = '',
  value,
  onChange,
  placeholder,
  rows = 5,
  name,
}: Common & { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; name?: string }) {
  const id = useId();
  const cvLang = useContext(CvLangContext);
  return (
    <div className={className}>
      <Label htmlFor={id} label={label} optional={optional} />
      {hint ? (
        <p id={`${id}-hint`} className="-mt-0.5 mb-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
      <textarea
        id={id}
        name={name}
        className="field-input min-h-24 resize-y leading-relaxed"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-describedby={[hint ? `${id}-hint` : '', `${id}-glyphs`].filter(Boolean).join(' ')}
        spellCheck
        lang={cvLang}
      />
      <GlyphNote id={`${id}-glyphs`} value={value} />
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  className = '',
  name,
}: {
  name?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} label={label} />
      <select id={id} name={name} className="field-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  name,
}: {
  name?: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-line accent-[var(--accent)]"
      />
      <label htmlFor={id} className="text-sm text-ink">
        {label}
      </label>
    </div>
  );
}

/** Month + year, grouped in a fieldset so screen readers announce "Start date, Month". */
export function DateField({
  legend,
  value,
  onChange,
  disabled = false,
  extraError = null,
  children,
  name,
}: {
  /** Base name of the controls: "<name>-month" and "<name>-year". */
  name?: string;
  legend: string;
  value: PartialDate;
  onChange: (v: PartialDate) => void;
  disabled?: boolean;
  extraError?: FieldError | null;
  children?: ReactNode;
}) {
  const { t, lang } = useI18n();
  const id = useId();
  const error = disabled ? null : dateError(value) ?? extraError;
  return (
    <fieldset className="min-w-0" aria-describedby={`${id}-err`}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <div>
          <label htmlFor={`${id}-m`} className="sr-only">
            {legend}: {t.fields.month}
          </label>
          <select
            id={`${id}-m`}
            name={name ? `${name}-month` : undefined}
            className="field-input disabled:opacity-50"
            value={value.month}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, month: e.target.value })}
          >
            <option value="">{t.fields.noMonth}</option>
            {MONTH_NAMES[lang].map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, '0')}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-y`} className="sr-only">
            {legend}: {t.fields.year}
          </label>
          <input
            id={`${id}-y`}
            name={name ? `${name}-year` : undefined}
            className="field-input disabled:opacity-50"
            inputMode="numeric"
            maxLength={4}
            placeholder={t.fields.year}
            value={value.year}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onChange({ ...value, year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
          />
        </div>
      </div>
      {children}
      <Message id={`${id}-err`} error={error} />
    </fieldset>
  );
}
