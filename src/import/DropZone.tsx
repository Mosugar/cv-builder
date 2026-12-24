import { FileUp } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../i18n';

const ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Drop a file here or choose one. By keyboard, the button opens the file picker. */
export function DropZone({ onFile }: { onFile: (file: File) => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const hint = useId();

  // On a page built as static HTML, a file may be chosen before the script runs: pick it up.
  useEffect(() => {
    const file = input.current?.files?.[0];
    if (file) {
      input.current!.value = '';
      onFile(file);
    }
  }, [onFile]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors sm:py-12 ${
        over ? 'border-ink bg-sunken' : 'border-line bg-surface'
      }`}
      data-testid="drop-zone"
    >
      <FileUp className="size-8 text-accent-text" aria-hidden />
      <p className="text-lg font-semibold text-ink max-sm:hidden">{t.import.dropTitle}</p>
      <button type="button" className="btn-primary px-5 py-2.5" onClick={() => input.current?.click()} aria-describedby={hint}>
        {t.import.choose}
      </button>
      <p id={hint} className="max-w-md text-sm leading-relaxed text-muted">
        {t.import.dropHint}
      </p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        tabIndex={-1}
        data-testid="import-file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
