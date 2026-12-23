import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ColorTarget, Design } from '../cv/types';
import { useI18n } from '../i18n';
import { ColorChooser } from './ColorChooser';
import type { CvDispatch } from './useCv';

export interface ColorPick {
  target: ColorTarget;
  x: number;
  y: number;
}

/** The colour choice opened by clicking the name, a section title or a line in the preview. */
export function ColorPopover({
  pick,
  design,
  dispatch,
  onClose,
  onOpenDesign,
}: {
  pick: ColorPick;
  design: Design;
  dispatch: CvDispatch;
  onClose: () => void;
  onOpenDesign: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: pick.x, top: pick.y });

  // Keep the panel inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margin = 12;
    setPos({
      left: Math.max(margin, Math.min(pick.x - width / 2, window.innerWidth - width - margin)),
      top: pick.y + 12 + height > window.innerHeight - margin ? Math.max(margin, pick.y - height - 12) : pick.y + 12,
    });
  }, [pick]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('input:checked, input')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (!ref.current?.contains(target) && !target.closest('[data-pick]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [onClose, pick.target]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={t.design.changeColour(t.design.targets[pick.target])}
      className="fixed z-50 w-[min(19rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-surface p-4 text-ink shadow-2xl"
      style={pos}
      data-testid="color-popover"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t.design.targets[pick.target]}</p>
        <button type="button" className="btn-ghost size-8 px-0" onClick={onClose} aria-label={t.editor.close}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <ColorChooser target={pick.target} design={design} dispatch={dispatch} compact />
      <button type="button" className="mt-3 text-[13px] text-muted underline underline-offset-2 hover:text-ink" onClick={onOpenDesign}>
        {t.steps.design} →
      </button>
    </div>
  );
}
