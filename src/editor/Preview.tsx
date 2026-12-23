import { useEffect, useRef, useState } from 'react';
import { hasContent } from '../cv/defaults';
import type { CV } from '../cv/types';
import { useI18n } from '../i18n';
import { renderCvPdf } from '../pdf/render';

const DEBOUNCE = 500;

type Status = 'loading' | 'ready' | 'error';

type Pdfjs = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<{ pdfjs: Pdfjs; worker: InstanceType<Pdfjs['PDFWorker']> }> | null = null;

/** Loads pdf.js once and keeps a single worker for every re-render. */
function loadPdfjs() {
  pdfjsPromise ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(
    ([pdfjs, workerUrl]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl.default;
      return { pdfjs, worker: new pdfjs.PDFWorker() };
    },
  );
  return pdfjsPromise;
}

/** Shows the real PDF pages, re-rendered shortly after the user stops typing. */
export function Preview({ cv, onPageCount }: { cv: CV; onPageCount: (n: number | null) => void }) {
  const { t } = useI18n();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [width, setWidth] = useState(0);
  const [pageCount, setPageCount] = useState(0);
  const pagesRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const firstRun = useRef(true);
  const empty = !hasContent(cv);

  // Generate the PDF (debounced, except the very first time).
  useEffect(() => {
    let cancelled = false;
    const delay = firstRun.current ? 0 : DEBOUNCE;
    firstRun.current = false;
    const timer = window.setTimeout(() => {
      renderCvPdf(cv)
        .then((b) => !cancelled && setBlob(b))
        .catch(() => !cancelled && setStatus('error'));
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cv]);

  // Track the available width so pages are drawn sharp at any size.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry!.contentRect.width);
      setWidth((prev) => (Math.abs(prev - w) > 8 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw the pages into fresh canvases, then swap them in at once to avoid flicker.
  useEffect(() => {
    if (!blob || !width) return;
    let cancelled = false;
    (async () => {
      try {
        const { pdfjs, worker } = await loadPdfjs();
        const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), worker });
        const doc = await task.promise;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const target = Math.min(width, 820);
        const canvases: HTMLCanvasElement[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (target / base.width) * ratio });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${target}px`;
          canvas.style.aspectRatio = `${base.width} / ${base.height}`;
          canvas.style.height = 'auto';
          canvas.className = 'block max-w-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.08),0_8px_24px_-8px_rgba(0,0,0,.18)]';
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', t.editor.pageLabel(n, doc.numPages));
          await page.render({ canvas, viewport }).promise;
          canvases.push(canvas);
        }
        await task.destroy();
        if (cancelled || !pagesRef.current) return;
        const nodes = canvases.map((c, i) => {
          const fig = document.createElement('figure');
          fig.className = 'flex flex-col items-center gap-2';
          const cap = document.createElement('figcaption');
          cap.className = 'text-xs tabular-nums text-muted';
          cap.textContent = t.editor.pageLabel(i + 1, canvases.length);
          fig.append(c, cap);
          return fig;
        });
        pagesRef.current.replaceChildren(...nodes);
        setPageCount(canvases.length);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [blob, width, t]);

  useEffect(() => {
    onPageCount(status === 'ready' ? pageCount : null);
  }, [status, pageCount, onPageCount]);

  return (
    <div ref={wrapRef} className="relative mx-auto w-full max-w-[820px]">
      <div ref={pagesRef} className="flex flex-col items-center gap-6" data-testid="preview-pages" />
      {status === 'loading' && (
        <div className="flex aspect-[1/1.414] w-full items-center justify-center bg-white text-sm text-neutral-500 shadow-sm">
          {t.editor.previewLoading}
        </div>
      )}
      {status === 'error' && (
        <p role="alert" className="mt-4 text-center text-sm text-danger">
          {t.editor.previewError}
        </p>
      )}
      {status === 'ready' && empty && (
        <p className="pointer-events-none absolute inset-x-6 top-24 text-center text-sm text-neutral-500">
          {t.editor.previewEmpty}
        </p>
      )}
    </div>
  );
}
