import { ArrowUpRight, Download } from 'lucide-react';
import { SITE_URL } from '../config';
import { hasContent } from '../cv/defaults';
import { toCVFile } from '../cv/schema';
import { loadCV, loadLibrary } from '../cv/storage';
import { useI18n } from '../i18n';
import { pdfFileName } from '../pdf/fileName';

/**
 * Shown at a former address to visitors who have CVs saved there. Browser storage belongs to one
 * address, so their CVs have to be exported here and imported at the new one.
 */
export function MovedNotice() {
  const { t, lang } = useI18n();
  const m = t.site.moved;
  const cvs = loadLibrary()
    .cvs.map((meta) => ({ meta, cv: loadCV(meta.id, lang) }))
    .filter(({ cv }) => hasContent(cv));

  const exportOne = (id: string) => {
    const cv = loadCV(id, lang);
    const blob = new Blob([JSON.stringify(toCVFile(cv), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = pdfFileName(cv).replace(/\.pdf$/, '.json');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <section className="border-b border-line bg-warn-soft text-ink" aria-labelledby="moved-title" data-testid="moved-notice">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <h2 id="moved-title" className="text-lg font-semibold">
          {m.title}
        </h2>
        <p className="mt-1 text-sm">{m.body}</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {m.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          {cvs.map(({ meta, cv }) => (
            <button key={meta.id} type="button" className="btn-outline bg-surface px-3" onClick={() => exportOne(meta.id)}>
              <Download className="size-4" aria-hidden />
              {m.export(meta.name || cv.contact.fullName.trim() || t.library.untitled)}
            </button>
          ))}
          <a href={SITE_URL + window.location.pathname} className="btn-primary px-3">
            {m.go}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
