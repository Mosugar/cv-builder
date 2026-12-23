import { CV_HEADINGS, formatLanguage, formatRange, joinParts, toBullets } from '../cv/format';
import { exampleCV } from '../cv/example';
import type { Lang } from '../cv/types';

/** A static HTML sketch of the CV template, filled with the fictional example. Decorative. */
export function Specimen({ lang }: { lang: Lang }) {
  const cv = exampleCV(lang);
  const h = CV_HEADINGS[lang];
  const c = cv.contact;
  const heading = 'mt-[5%] border-b border-[#111] pb-0.5 text-[0.78em] font-bold';
  const small = 'text-[0.62em] leading-[1.45]';
  return (
    <div
      aria-hidden
      data-testid="specimen"
      className="relative aspect-[1/1.414] w-full select-none overflow-hidden rounded-[3px] bg-white px-[7%] py-[6%] text-[#111] shadow-[0_1px_2px_rgba(0,0,0,.06),0_30px_60px_-20px_rgba(0,0,0,.35)]"
    >
      <p className="text-[1.35em] font-bold leading-tight">{c.fullName}</p>
      <p className="mt-0.5 text-[0.8em]">{c.headline}</p>
      <p className="mt-1.5 text-[0.6em] text-[#444]">{joinParts([c.email, c.phone, c.location], ' | ')}</p>
      <p className={heading}>{h.summary}</p>
      <p className={`mt-1.5 ${small}`}>{cv.summary}</p>
      <p className={heading}>{h.experience}</p>
      {cv.experience.map((job) => (
        <div key={job.id} className="mt-1.5">
          <p className="text-[0.66em] font-bold">{job.title}</p>
          <p className={`${small} text-[#444]`}>{joinParts([job.employer, job.city], ', ')}</p>
          <p className={`${small} text-[#444]`}>{formatRange(job, lang)}</p>
          <ul className={`mt-0.5 ${small}`}>
            {toBullets(job.description)
              .slice(0, 2)
              .map((b) => (
                <li key={b} className="flex gap-1.5">
                  <span>•</span>
                  <span>{b}</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <p className={heading}>{h.education}</p>
      {cv.education.map((e) => (
        <div key={e.id} className="mt-1.5">
          <p className="text-[0.66em] font-bold">{e.degree}</p>
          <p className={`${small} text-[#444]`}>
            {joinParts([e.school, e.city], ', ')} · {formatRange(e, lang)}
          </p>
        </div>
      ))}
      <p className={heading}>{h.skills}</p>
      <p className={`mt-1.5 ${small}`}>{cv.skills.map((s) => s.name).join(' · ')}</p>
      <p className={heading}>{h.languages}</p>
      <p className={`mt-1.5 ${small}`}>{cv.languages.map((l) => formatLanguage(l.name, l.level, lang)).join(' · ')}</p>
    </div>
  );
}
