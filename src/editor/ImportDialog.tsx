import { Loader2, X } from 'lucide-react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { CV } from '../cv/types';
import { useI18n } from '../i18n';
import { DropZone } from '../import/DropZone';

// The import code (and pdf.js) is only downloaded once a file is chosen.
const ImportFlow = lazy(() => import('../import/ImportFlow'));

/** "Import my old CV": a large dialog over the editor. The imported CV always opens as a new CV. */
export function ImportDialog({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (cv: CV) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setFile(null);
        onClose();
      }}
      aria-labelledby="import-dialog-title"
      className="m-auto h-[calc(100dvh-1rem)] max-h-none w-[min(76rem,calc(100vw-1rem))] max-w-none rounded-xl border border-line bg-bg p-0 text-ink shadow-2xl backdrop:bg-black/40 sm:h-[calc(100dvh-3rem)]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <p id="import-dialog-title" className="font-display text-2xl leading-tight">
            {t.import.title}
          </p>
          <button type="button" className="btn-ghost size-9 px-0" onClick={() => ref.current?.close()} aria-label={t.editor.close}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pt-5 sm:px-6">
          {file ? (
            <Suspense
              fallback={
                <p role="status" className="flex items-center gap-2 py-10 text-muted">
                  <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden />
                  {t.import.reading}
                </p>
              }
            >
              <ImportFlow file={file} onCreate={onCreate} onScratch={() => ref.current?.close()} onReset={() => setFile(null)} />
            </Suspense>
          ) : (
            <div className="pb-6">
              <DropZone onFile={setFile} />
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
