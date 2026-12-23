import { CV_HEADINGS, formatRange, joinParts, toBullets } from '../cv/format';
import { exampleCV } from '../cv/example';
import type { Lang } from '../cv/types';

/** A static HTML sketch of the CV template, filled with the fictional example. Decorative. */
export function Specimen({ lang }: { lang: Lang }) {
  const cv = exampleCV(lang);
  const h = CV_HEADINGS[lang];
  const job = cv.experience[0]!;
  const c = cv.contact;
  return (
    <div
      aria-hidden
      className="relative aspect-[1/1.414] w-full select-none overflow-hidden rounded-[3px] bg-white p-[7%] text-[#111] shadow-[0_1px_2px_rgba(0,0,0,.06),0_30px_60px_-20px_rgba(0,0,0,.35)]"
    >
      <p className="text-[1.35em] font-bold leading-tight">{c.fullName}</p>
      <p className="mt-0.5 text-[0.8em]">{c.headline}</p>
      <p className="mt-1.5 text-[0.62em] text-[#444]">{joinParts([c.email, c.phone, c.location], '  |  ')}</p>
      <p className="mt-[6%] border-b border-[#111] pb-0.5 text-[0.78em] font-bold">{h.summary}</p>
      <p className="mt-1.5 text-[0.62em] leading-[1.45]">{cv.summary}</p>
      <p className="mt-[6%] border-b border-[#111] pb-0.5 text-[0.78em] font-bold">{h.experience}</p>
      <div className="mt-1.5 flex justify-between gap-2 text-[0.66em]">
        <span className="font-bold">{job.title}</span>
        <span className="shrink-0 text-[#444]">{formatRange(job, lang)}</span>
      </div>
      <p className="text-[0.62em] text-[#444]">{joinParts([job.employer, job.city], ', ')}</p>
      <ul className="mt-1 space-y-0.5 text-[0.62em] leading-[1.45]">
        {toBullets(job.description).map((b) => (
          <li key={b} className="flex gap-1.5">
            <span>•</span>
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <p className="mt-[6%] border-b border-[#111] pb-0.5 text-[0.78em] font-bold">{h.skills}</p>
      <p className="mt-1.5 text-[0.62em]">{cv.skills.map((s) => s.name).join('  ·  ')}</p>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}
