import { AlertTriangle, Check } from 'lucide-react';
import { useId, useState } from 'react';
import { BLACK } from '../cv/defaults';
import { MIN_CONTRAST, PRESETS, contrastRatio, normalizeHex } from '../cv/design';
import type { ColorTarget, Design } from '../cv/types';
import { useI18n } from '../i18n';
import type { CvDispatch } from './useCv';

const formatRatio = (r: number, lang: string) => r.toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Colour of one part of the CV (name, section titles or lines). Body text is never coloured. */
export function ColorChooser({ target, design, dispatch, compact = false }: { target: ColorTarget; design: Design; dispatch: CvDispatch; compact?: boolean }) {
  const { t, lang } = useI18n();
  const id = useId();
  const color = design.colors[target];
  const ratio = contrastRatio(color);
  const low = ratio < MIN_CONTRAST;
  const set = (value: string) => dispatch({ type: 'design', patch: { colors: { ...design.colors, [target]: value } } });
  const name = t.design.targets[target];

  return (
    <fieldset className="min-w-0" data-testid={`colors-${target}`}>
      <legend className={`${compact ? 'sr-only' : 'mb-2 text-sm font-semibold text-ink'}`}>{name}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${name}: ${t.design.colours}`}>
        {PRESETS.map((p) => {
          const selected = p.color.toLowerCase() === color.toLowerCase();
          return (
            <label
              key={p.id}
              className="relative flex size-8 cursor-pointer items-center justify-center rounded-full border border-line has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]"
              style={{ background: p.color }}
              title={t.design.presets[p.id]}
            >
              <input
                type="radio"
                name={`${id}-preset`}
                className="sr-only"
                checked={selected}
                onChange={() => set(p.color)}
                aria-label={t.design.presets[p.id]}
              />
              {selected ? <Check className="size-4 text-white" aria-hidden /> : null}
            </label>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-[13px] text-muted">
          {t.design.custom}
          <input
            type="color"
            value={color}
            onChange={(e) => set(e.target.value)}
            className="mt-1 h-9 w-12 cursor-pointer rounded border border-line bg-surface p-0.5"
          />
        </label>
        {/* Keyed by the colour so it follows changes made elsewhere (presets, undo). */}
        <HexInput key={color} color={color} label={t.design.hex} onChange={set} />
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-[13px] ${low ? 'text-danger' : 'text-muted'}`} role={low ? 'alert' : undefined}>
        {low ? <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> : null}
        {low ? t.design.lowContrast(formatRatio(ratio, lang)) : t.design.contrast(formatRatio(ratio, lang))}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
        <button
          type="button"
          className="font-medium text-accent-text underline underline-offset-2"
          onClick={() => dispatch({ type: 'design', patch: { colors: { name: color, headings: color, lines: color } } })}
        >
          {t.design.applyAll}
        </button>
        <button
          type="button"
          className="text-muted underline underline-offset-2 hover:text-ink"
          onClick={() => dispatch({ type: 'design', patch: { colors: { name: BLACK, headings: BLACK, lines: BLACK } } })}
        >
          {t.design.backToBlack}
        </button>
      </div>
    </fieldset>
  );
}

function HexInput({ color, label, onChange }: { color: string; label: string; onChange: (hex: string) => void }) {
  const [hex, setHex] = useState(color);
  return (
    <label className="flex flex-col text-[13px] text-muted">
      {label}
      <input
        type="text"
        value={hex}
        maxLength={7}
        spellCheck={false}
        className="field-input mt-1 w-28 font-mono"
        onChange={(e) => setHex(e.target.value)}
        onBlur={() => {
          const v = normalizeHex(hex);
          if (v) onChange(v);
          else setHex(color);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          const v = normalizeHex(hex);
          if (v) onChange(v);
        }}
      />
    </label>
  );
}
