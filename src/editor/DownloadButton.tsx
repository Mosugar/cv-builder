import { ChevronDown, Download, FileText, Loader2 } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useMenu } from './useMenu';

export type DownloadFormat = 'pdf' | 'word';

interface Props {
  onDownload: (format: DownloadFormat) => void;
  /** The format being prepared, if any. */
  busy: DownloadFormat | null;
  /** The font Word shows instead of the CV's web font: "Arial" or "Georgia". */
  wordFont: string;
  /** In the top bar: on small screens the label becomes "PDF". */
  compact?: boolean;
  /** Opens the menu above the button, for a button at the bottom of the page. */
  up?: boolean;
  testId?: string;
}

/** "Download PDF" stays one click; a small menu next to it offers the Word file. */
export function DownloadButton({ onDownload, busy, wordFont, compact = false, up = false, testId }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useMenu(open, close, root, button);

  const label = busy === 'word' ? t.editor.downloadingWord : busy === 'pdf' ? t.editor.downloading : t.editor.download;
  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-ink hover:bg-sunken focus-visible:bg-sunken';

  return (
    <div ref={root} className="relative flex">
      <button
        type="button"
        className={`btn-primary rounded-r-none ${compact ? 'px-3 sm:px-4' : ''}`}
        onClick={() => onDownload('pdf')}
        disabled={busy !== null}
        data-testid={testId}
      >
        {busy ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
        <span className={`whitespace-nowrap ${compact ? 'max-sm:sr-only' : ''}`}>{label}</span>
        {compact ? (
          <span className="sm:hidden" aria-hidden>
            PDF
          </span>
        ) : null}
      </button>
      <button
        ref={button}
        type="button"
        className="btn-primary rounded-l-none border-l border-accent-ink/30 px-2"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t.editor.moreFormats}
        title={t.editor.moreFormats}
        disabled={busy !== null}
        onClick={() => setOpen((o) => !o)}
        data-testid={testId ? `${testId}-formats` : undefined}
      >
        <ChevronDown className="size-4" aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={t.editor.moreFormats}
          className={`absolute right-0 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-surface p-1.5 shadow-xl ${up ? 'bottom-11' : 'top-11'}`}
        >
          <p className="px-3 pb-2 pt-1.5 text-xs leading-relaxed text-muted">{t.editor.formatsNote}</p>
          <button
            type="button"
            data-item
            className={item}
            onClick={() => {
              setOpen(false);
              onDownload('word');
            }}
          >
            <FileText className="size-4 text-muted" aria-hidden />
            {t.editor.downloadWord}
          </button>
          <p className="px-3 pb-1.5 pt-1 text-xs leading-relaxed text-muted">{t.editor.wordFontNote(wordFont)}</p>
        </div>
      )}
    </div>
  );
}
