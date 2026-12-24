type Pdfjs = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<{ pdfjs: Pdfjs; worker: InstanceType<Pdfjs['PDFWorker']> }> | null = null;

/** Loads pdf.js once and keeps a single worker, shared by the preview and the import. */
export function loadPdfjs() {
  pdfjsPromise ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(
    ([pdfjs, workerUrl]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl.default;
      return { pdfjs, worker: new pdfjs.PDFWorker() };
    },
  );
  return pdfjsPromise;
}
