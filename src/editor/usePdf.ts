import { useEffect, useRef, useState } from 'react';
import type { CV } from '../cv/types';
import { countPdfPages } from '../pdf/pageCount';

const DEBOUNCE = 500;

export type PdfStatus = 'pending' | 'ready' | 'error';

/** The PDF engine is a large download: it is only fetched when a PDF is first needed. */
export const loadRenderer = () => import('../pdf/render');

/**
 * Generates the CV's PDF shortly after the user stops typing and counts its pages. Used by
 * the preview and by the review step, even when the preview is hidden (on phones).
 */
export function usePdf(cv: CV) {
  const [result, setResult] = useState<{ blob: Blob; pages: number } | null>(null);
  const [status, setStatus] = useState<PdfStatus>('pending');
  const first = useRef(true);

  useEffect(() => {
    let cancelled = false;
    const delay = first.current ? 0 : DEBOUNCE;
    first.current = false;
    const timer = window.setTimeout(async () => {
      try {
        const { renderCvPdf } = await loadRenderer();
        const blob = await renderCvPdf(cv);
        const pages = countPdfPages(new Uint8Array(await blob.arrayBuffer()));
        if (cancelled) return;
        setResult({ blob, pages });
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cv]);

  return { blob: result?.blob ?? null, pageCount: result?.pages ?? null, status };
}
