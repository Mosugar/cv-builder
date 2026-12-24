import { sectionOrder } from './defaults';
import { CV_HEADINGS, formatDate, formatLanguage, formatRange, joinParts, toBullets } from './format';
import { displayUrl, linkItem, mailtoHref, telHref, webHref, type LinkItem } from './links';
import type { CV, Lang, SectionId } from './types';

/** Collapses runs of spaces and tabs. Double spaces make the PDF engine break lines with a hyphen. */
export function tidy(text: string): string {
  return text.replace(/[ \t\u00a0]+/g, ' ').trim();
}

export interface OutlineEntry {
  id: string;
  title: string;
  sub: string;
  /** A short clickable address shown on the subtitle line. */
  link: LinkItem | null;
  date: string;
  /** A plain line shown before the bullets, such as the technologies of a project. */
  extra: string;
  bullets: string[];
}

export type OutlineSection =
  | { id: SectionId; title: string; kind: 'paragraphs'; paragraphs: string[] }
  | { id: SectionId; title: string; kind: 'entries'; entries: OutlineEntry[] }
  /** Short items shown one after the other, such as skills. */
  | { id: SectionId; title: string; kind: 'items'; items: string[] };

/** What a CV file shows, in order, whatever its format: the PDF and the Word file both draw this. */
export interface CvOutline {
  lang: Lang;
  name: string;
  headline: string;
  contact: LinkItem[];
  sections: OutlineSection[];
}

const filled = (...values: string[]) => values.some((v) => v.trim() !== '');

/** Email, phone, city and links, in that order, with their link targets. */
function contactItems(cv: CV): LinkItem[] {
  const c = cv.contact;
  const items: LinkItem[] = [];
  const email = tidy(c.email);
  if (email) items.push({ text: email, prefix: '', href: mailtoHref(email) });
  const phone = tidy(c.phone);
  if (phone) items.push({ text: phone, prefix: '', href: telHref(phone) });
  const location = tidy(c.location);
  if (location) items.push({ text: location, prefix: '', href: null });
  for (const link of cv.links) {
    const item = linkItem({ ...link, url: tidy(link.url), label: tidy(link.label) });
    if (item) items.push(item);
  }
  return items;
}

const entry = (id: string, title: string, sub: string, date: string, description: string, link: LinkItem | null = null, extra = ''): OutlineEntry => ({
  id,
  title: tidy(title),
  sub: tidy(sub),
  link,
  date,
  extra,
  bullets: toBullets(description).map(tidy),
});

function section(cv: CV, id: SectionId): OutlineSection | null {
  const lang = cv.settings.cvLanguage;
  const h = CV_HEADINGS[lang];
  const entries = (title: string, list: OutlineEntry[]): OutlineSection | null => (list.length ? { id, title, kind: 'entries', entries: list } : null);
  switch (id) {
    case 'summary': {
      const paragraphs = cv.summary.split(/\r?\n/).map(tidy).filter(Boolean);
      return paragraphs.length ? { id, title: h.summary, kind: 'paragraphs', paragraphs } : null;
    }
    case 'experience':
      return entries(
        h.experience,
        cv.experience
          .filter((e) => filled(e.title, e.employer, e.city, e.description, e.start.year))
          .map((e) => entry(e.id, e.title, joinParts([e.employer, e.city], ', '), formatRange(e, lang), e.description)),
      );
    case 'projects':
      return entries(
        h.projects,
        cv.projects
          .filter((p) => filled(p.name, p.role, p.url, p.technologies, p.description))
          .map((p) => {
            const href = webHref(p.url);
            const link = p.url.trim() ? { text: href ? displayUrl(p.url) : tidy(p.url), prefix: '', href } : null;
            // French puts a space before the colon.
            const extra = p.technologies.trim() ? `${h.technologies}${lang === 'fr' ? ' : ' : ': '}${tidy(p.technologies)}` : '';
            return entry(p.id, p.name, p.role, formatRange(p, lang), p.description, link, extra);
          }),
      );
    case 'education':
      return entries(
        h.education,
        cv.education
          .filter((e) => filled(e.degree, e.school, e.city, e.description, e.start.year))
          .map((e) => entry(e.id, e.degree, joinParts([e.school, e.city], ', '), formatRange(e, lang), e.description)),
      );
    case 'skills': {
      const items = cv.skills.map((x) => tidy(x.name)).filter(Boolean);
      return items.length ? { id, title: h.skills, kind: 'items', items } : null;
    }
    case 'languages': {
      const items = cv.languages.filter((l) => l.name.trim()).map((l) => formatLanguage(tidy(l.name), l.level, lang));
      return items.length ? { id, title: h.languages, kind: 'items', items } : null;
    }
    case 'courses':
      return entries(
        h.courses,
        cv.courses.filter((x) => filled(x.name, x.institution, x.description)).map((x) => entry(x.id, x.name, x.institution, formatDate(x.date, lang), x.description)),
      );
    default: {
      const sectionId = id.slice('custom:'.length);
      const custom = cv.customSections.find((x) => x.id === sectionId);
      if (!custom) return null;
      return entries(
        tidy(custom.title) || h.other,
        cv.custom
          .filter((e) => e.sectionId === sectionId && filled(e.title, e.subtitle, e.description, e.start.year))
          .map((e) => entry(e.id, e.title, e.subtitle, formatRange(e, lang), e.description)),
      );
    }
  }
}

/** The visible sections of a CV, in the user's order, with empty fields and entries left out. */
export function cvOutline(cv: CV): CvOutline {
  const hidden = new Set(cv.layout.hidden);
  return {
    lang: cv.settings.cvLanguage,
    name: tidy(cv.contact.fullName),
    headline: tidy(cv.contact.headline),
    contact: contactItems(cv),
    sections: sectionOrder(cv)
      .filter((id) => !hidden.has(id))
      .map((id) => section(cv, id))
      .filter((s): s is OutlineSection => s !== null),
  };
}

/** The file's title: "CV – Ana Silva", or "CV" without a name. */
export function documentTitle(cv: CV): string {
  const name = cv.contact.fullName.trim();
  return name ? `CV – ${name}` : 'CV';
}
