import type { CV, CVSettings, ListEntryMap, ListSection, PartialDate } from './types';

export const SCHEMA_VERSION = 1;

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

export function emptyCV(settings: CVSettings = defaultSettings()): CV {
  return {
    contact: { fullName: '', headline: '', email: '', phone: '', location: '', linkedin: '', website: '' },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    languages: [],
    courses: [],
    settings: { ...settings },
    isExample: false,
  };
}

export function newEntry<S extends ListSection>(section: S): ListEntryMap[S] {
  const id = newId();
  const range = { start: emptyDate(), end: emptyDate(), current: false };
  const entries: { [K in ListSection]: ListEntryMap[K] } = {
    experience: { id, title: '', employer: '', city: '', description: '', ...range },
    education: { id, degree: '', school: '', city: '', description: '', ...range },
    skills: { id, name: '' },
    languages: { id, name: '', level: '' },
    courses: { id, name: '', institution: '', date: emptyDate(), description: '' },
  };
  return entries[section];
}

/** True when the user has typed anything worth protecting. Settings don't count. */
export function hasContent(cv: CV): boolean {
  const filled = (v: unknown): boolean => {
    if (typeof v === 'string') return v.trim() !== '';
    if (Array.isArray(v)) return v.some(filled);
    if (v && typeof v === 'object') {
      return Object.entries(v).some(([k, val]) => k !== 'id' && k !== 'current' && filled(val));
    }
    return false;
  };
  return (
    filled(cv.contact) ||
    filled(cv.summary) ||
    filled(cv.experience) ||
    filled(cv.education) ||
    filled(cv.skills) ||
    filled(cv.languages) ||
    filled(cv.courses)
  );
}
