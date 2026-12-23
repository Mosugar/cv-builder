import type { BuiltInSection, CV, CVSettings, Design, Layout, ListEntryMap, ListSection, PartialDate, SectionId } from './types';

/** 2: links list, projects, custom sections, layout, design and photo. */
export const SCHEMA_VERSION = 2;

export const emptyDate = (): PartialDate => ({ month: '', year: '' });

let counter = 0;
export function newId(): string {
  counter += 1;
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${random}${counter.toString(36)}`;
}

export function defaultSettings(lang: CVSettings['cvLanguage'] = 'en'): CVSettings {
  return { cvLanguage: lang, paper: 'A4', cvLanguageChosen: false };
}

/**
 * An empty CV whose language the user never picked follows the interface language.
 * Returns the updated CV, or null when nothing should change.
 */
export function followInterfaceLanguage(cv: CV, lang: CVSettings['cvLanguage']): CV | null {
  if (cv.settings.cvLanguageChosen || cv.settings.cvLanguage === lang || hasContent(cv)) return null;
  return { ...cv, settings: { ...cv.settings, cvLanguage: lang } };
}

export const BUILT_IN_SECTIONS: BuiltInSection[] = ['summary', 'experience', 'projects', 'education', 'skills', 'languages', 'courses'];

export const BLACK = '#111111';

export function defaultDesign(): Design {
  return {
    font: 'plex-sans',
    bodySize: 10,
    nameSize: 20,
    headingSize: 11.5,
    spacing: 1,
    margin: 48,
    colors: { name: BLACK, headings: BLACK, lines: BLACK },
  };
}

export function defaultLayout(): Layout {
  return { order: [...BUILT_IN_SECTIONS], hidden: [] };
}

/** The sections in PDF order: saved order first, then any section missing from it. */
export function sectionOrder(cv: Pick<CV, 'layout' | 'customSections'>): SectionId[] {
  const all: SectionId[] = [...BUILT_IN_SECTIONS, ...cv.customSections.map((s) => `custom:${s.id}` as const)];
  const known = new Set<SectionId>(all);
  const order = cv.layout.order.filter((id, i, list) => known.has(id) && list.indexOf(id) === i);
  return [...order, ...all.filter((id) => !order.includes(id))];
}

export function emptyCV(settings: CVSettings = defaultSettings()): CV {
  return {
    contact: { fullName: '', headline: '', email: '', phone: '', location: '' },
    links: [],
    summary: '',
    experience: [],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    courses: [],
    customSections: [],
    custom: [],
    layout: defaultLayout(),
    design: defaultDesign(),
    photo: null,
    settings: { ...settings },
    example: null,
  };
}

export function newEntry<S extends ListSection>(section: S): ListEntryMap[S] {
  const id = newId();
  const range = { start: emptyDate(), end: emptyDate(), current: false };
  const entries: { [K in ListSection]: ListEntryMap[K] } = {
    links: { id, kind: 'linkedin', label: '', url: '' },
    experience: { id, title: '', employer: '', city: '', description: '', ...range },
    education: { id, degree: '', school: '', city: '', description: '', ...range },
    projects: { id, name: '', role: '', url: '', technologies: '', description: '', ...range },
    skills: { id, name: '' },
    languages: { id, name: '', level: '' },
    courses: { id, name: '', institution: '', date: emptyDate(), description: '' },
    custom: { id, sectionId: '', title: '', subtitle: '', description: '', ...range },
  };
  return entries[section];
}

/** True when the user has added anything worth protecting. Settings, layout and design don't count. */
export function hasContent(cv: CV): boolean {
  const filled = (v: unknown): boolean => {
    if (typeof v === 'string') return v.trim() !== '';
    if (Array.isArray(v)) return v.some(filled);
    if (v && typeof v === 'object') {
      return Object.entries(v).some(([k, val]) => k !== 'id' && k !== 'current' && k !== 'kind' && k !== 'sectionId' && filled(val));
    }
    return false;
  };
  return (
    filled(cv.contact) ||
    filled(cv.links) ||
    filled(cv.summary) ||
    filled(cv.experience) ||
    filled(cv.education) ||
    filled(cv.projects) ||
    filled(cv.skills) ||
    filled(cv.languages) ||
    filled(cv.courses) ||
    filled(cv.custom) ||
    cv.customSections.some((s) => s.title.trim() !== '') ||
    cv.photo !== null
  );
}
