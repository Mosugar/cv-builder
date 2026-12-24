import { sectionOrder } from '../cv/defaults';
import { CV_HEADINGS, formatDate, formatLanguage, formatRange, joinParts, toBullets } from '../cv/format';
import type { CV, SectionId } from '../cv/types';

/** An example CV as plain HTML, laid out like the PDF template, so it reads without JavaScript. */
export function CvSheet({ cv }: { cv: CV }) {
  const lang = cv.settings.cvLanguage;
  const h = CV_HEADINGS[lang];
  const c = cv.contact;
  const hidden = new Set(cv.layout.hidden);

  const Heading = ({ children }: { children: string }) => (
    <h3 className="mt-6 border-b border-[#111] pb-1 text-[15px] font-bold text-[#111]">{children}</h3>
  );
  const Bullets = ({ text }: { text: string }) =>
    text.trim() ? (
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {toBullets(text).map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    ) : null;
  const Entry = ({ title, sub, dates, extra, text }: { title: string; sub: string; dates: string; extra?: string; text: string }) => (
    <div className="mt-3">
      <p className="font-bold text-[#111]">{title}</p>
      {sub ? <p className="text-[#444]">{sub}</p> : null}
      {dates ? <p className="text-[#444]">{dates}</p> : null}
      {extra ? <p>{extra}</p> : null}
      <Bullets text={text} />
    </div>
  );

  const section = (id: SectionId) => {
    if (hidden.has(id)) return null;
    switch (id) {
      case 'summary':
        return cv.summary ? (
          <section key={id}>
            <Heading>{h.summary}</Heading>
            <p className="mt-2">{cv.summary}</p>
          </section>
        ) : null;
      case 'experience':
        return cv.experience.length ? (
          <section key={id}>
            <Heading>{h.experience}</Heading>
            {cv.experience.map((e) => (
              <Entry key={e.id} title={e.title} sub={joinParts([e.employer, e.city], ', ')} dates={formatRange(e, lang)} text={e.description} />
            ))}
          </section>
        ) : null;
      case 'projects':
        return cv.projects.length ? (
          <section key={id}>
            <Heading>{h.projects}</Heading>
            {cv.projects.map((p) => (
              <Entry
                key={p.id}
                title={p.name}
                sub={joinParts([p.role, p.url], ' · ')}
                dates={formatRange(p, lang)}
                extra={p.technologies ? `${h.technologies}${lang === 'fr' ? ' : ' : ': '}${p.technologies}` : ''}
                text={p.description}
              />
            ))}
          </section>
        ) : null;
      case 'education':
        return cv.education.length ? (
          <section key={id}>
            <Heading>{h.education}</Heading>
            {cv.education.map((e) => (
              <Entry key={e.id} title={e.degree} sub={joinParts([e.school, e.city], ', ')} dates={formatRange(e, lang)} text={e.description} />
            ))}
          </section>
        ) : null;
      case 'skills':
        return cv.skills.length ? (
          <section key={id}>
            <Heading>{h.skills}</Heading>
            <p className="mt-2">{cv.skills.map((s) => s.name).join(' · ')}</p>
          </section>
        ) : null;
      case 'languages':
        return cv.languages.length ? (
          <section key={id}>
            <Heading>{h.languages}</Heading>
            <p className="mt-2">{cv.languages.map((l) => formatLanguage(l.name, l.level, lang)).join(' · ')}</p>
          </section>
        ) : null;
      case 'courses':
        return cv.courses.length ? (
          <section key={id}>
            <Heading>{h.courses}</Heading>
            {cv.courses.map((x) => (
              <Entry key={x.id} title={x.name} sub={x.institution} dates={formatDate(x.date, lang)} text={x.description} />
            ))}
          </section>
        ) : null;
      default: {
        const s = cv.customSections.find((x) => `custom:${x.id}` === id);
        const entries = cv.custom.filter((e) => `custom:${e.sectionId}` === id);
        return s && entries.length ? (
          <section key={id}>
            <Heading>{s.title || h.other}</Heading>
            {entries.map((e) => (
              <Entry key={e.id} title={e.title} sub={e.subtitle} dates={formatRange(e, lang)} text={e.description} />
            ))}
          </section>
        ) : null;
      }
    }
  };

  return (
    <article lang={lang} className="rounded-[3px] bg-white px-6 py-7 text-[14px] leading-relaxed text-[#222] shadow-[0_1px_2px_rgba(0,0,0,.06),0_20px_40px_-20px_rgba(0,0,0,.3)] sm:px-10 sm:py-9">
      <p className="text-2xl font-bold leading-tight text-[#111]">{c.fullName}</p>
      <p className="mt-1 text-[16px] text-[#111]">{c.headline}</p>
      <p className="mt-2 text-[13px] text-[#444]">{joinParts([c.email, c.phone.replace(/ /g, '\u00a0'), c.location], ' | ')}</p>
      {sectionOrder(cv).map(section)}
    </article>
  );
}
