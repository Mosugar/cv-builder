import { Loader2 } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import type { CV, Lang } from '../cv/types';
import { MESSAGES } from '../i18n';
import { DropZone } from '../import/DropZone';
import { GUIDE_LIST } from './guides/list';
import { checkPath, editorPath } from './routes';
import { Shell } from './Shell';

const ImportFlow = lazy(() => import('../import/ImportFlow'));

/** Drop zone, then what software reads, then (if wanted) the sorted fields and a new CV in the editor. */
function CheckTool({ lang }: { lang: Lang }) {
  const m = MESSAGES[lang].import;
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);

  const create = async (cv: CV) => {
    const { addImportedCV, loadLibrary, saveLibrary } = await import('../cv/storage');
    const library = loadLibrary();
    if (addImportedCV(library, cv) && saveLibrary(library)) window.location.assign(editorPath(lang));
    else setFailed(true);
  };

  if (!file) return <DropZone onFile={setFile} />;
  return (
    <>
      {failed ? (
        <p role="alert" className="mb-4 rounded-lg border border-line bg-warn-soft p-4 text-ink">
          {m.saveFailed}
        </p>
      ) : null}
      <Suspense
        fallback={
          <p role="status" className="flex items-center gap-2 py-10 text-muted">
            <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden />
            {m.reading}
          </p>
        }
      >
        <ImportFlow file={file} onCreate={(cv) => void create(cv)} onScratch={() => window.location.assign(editorPath(lang))} onReset={() => setFile(null)} />
      </Suspense>
    </>
  );
}

/** /fr/tester-cv-ats and /en/ats-cv-check: built as static HTML, then the drop zone comes alive. */
export function CheckPage({ lang }: { lang: Lang }) {
  const t = MESSAGES[lang].site;
  const c = t.check;
  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  const guide = GUIDE_LIST.find((g) => g.lang === lang && (g.id === 'cv-ats' || g.id === 'ats-friendly-resume'));
  return (
    <Shell lang={lang} other={{ href: checkPath(other), label: t.translation, lang: other }}>
      <main id="content" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
        <p className="eyebrow mb-4">{c.eyebrow}</p>
        <h1 className="max-w-4xl font-display text-[clamp(2.4rem,6vw,3.75rem)] leading-[1.02]">{c.h1}</h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted">{c.intro}</p>
        <div className="mt-8" data-testid="check-tool">
          <CheckTool lang={lang} />
        </div>
        <div className="mt-16 grid gap-10 border-t border-line pt-10 md:grid-cols-3">
          <section>
            <h2 className="font-display text-3xl leading-tight">{c.what}</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed marker:text-accent-text">
              {c.whatList.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-display text-3xl leading-tight">{c.notTitle}</h2>
            <p className="mt-4 leading-relaxed">{c.notBody}</p>
          </section>
          <section>
            <h2 className="font-display text-3xl leading-tight">{c.privacyTitle}</h2>
            <p className="mt-4 leading-relaxed">{c.privacyBody}</p>
          </section>
        </div>
        {guide && !guide.draft ? (
          <p className="mt-10">
            <a href={guide.path} className="font-medium text-accent-text underline underline-offset-2">
              {c.guideLink}
            </a>
          </p>
        ) : null}
      </main>
    </Shell>
  );
}
