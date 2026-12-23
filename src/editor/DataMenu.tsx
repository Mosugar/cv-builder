import { Download, FileUp, MoreHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';

interface Props {
  onExport: () => void;
  onImport: () => void;
  onExample: () => void;
  onClear: () => void;
  extra?: ReactNode;
}

/** A small disclosure menu for data actions. */
export function DataMenu({ onExport, onImport, onExample, onClear, extra }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
        return;
      }
      // Arrow keys, Home and End move between the menu's buttons.
      const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-item]') ?? []);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const moves: Record<string, number> = {
        ArrowDown: (current + 1) % items.length,
        ArrowUp: (current - 1 + items.length) % items.length,
        Home: 0,
        End: items.length - 1,
      };
      if (e.key in moves && items.length) {
        e.preventDefault();
        items[moves[e.key]!]?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    root.current?.querySelector<HTMLElement>('[data-item]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-sunken focus-visible:bg-sunken';

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className="btn-ghost size-9 px-0"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t.editor.menu}
        title={t.editor.menu}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={t.editor.menu}
          className="absolute right-0 top-11 z-40 w-72 rounded-lg border border-line bg-surface p-1.5 shadow-xl"
        >
          <button type="button" data-item className={item} onClick={run(onExample)}>
            <Sparkles className="size-4 text-muted" aria-hidden />
            {t.editor.tryExample}
          </button>
          <button type="button" data-item className={item} onClick={run(onExport)}>
            <Download className="size-4 text-muted" aria-hidden />
            {t.editor.exportJson}
          </button>
          <button type="button" data-item className={item} onClick={run(onImport)}>
            <FileUp className="size-4 text-muted" aria-hidden />
            {t.editor.importJson}
          </button>
          <div className="my-1 border-t border-line" />
          <button type="button" data-item className={`${item} text-danger`} onClick={run(onClear)}>
            <Trash2 className="size-4" aria-hidden />
            {t.editor.clearData}
          </button>
          {extra ? <div className="mt-1 border-t border-line px-3 pb-1.5 pt-3">{extra}</div> : null}
        </div>
      )}
    </div>
  );
}
