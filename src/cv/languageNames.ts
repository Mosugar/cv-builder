import { fold, rankSuggestions, type Suggestion } from './search';
import type { Lang } from './types';

/**
 * Languages offered in the list, most common first for people applying in France and Morocco.
 * Names come from the browser (Intl.DisplayNames), so nothing is downloaded.
 */
const CODES = [
  'fr', 'en', 'ar', 'es', 'de', 'it', 'pt', 'ary', 'zgh', 'kab', 'shi', 'tzm', 'nl', 'ru', 'zh', 'ja', 'ko', 'tr',
  'pl', 'ro', 'uk', 'el', 'sv', 'no', 'da', 'fi', 'cs', 'sk', 'hu', 'bg', 'hr', 'sr', 'bs', 'sl', 'sq', 'mk', 'lt',
  'lv', 'et', 'ga', 'cy', 'eu', 'ca', 'gl', 'br', 'co', 'oc', 'lb', 'is', 'mt', 'he', 'fa', 'ku', 'ur', 'hi', 'bn',
  'pa', 'gu', 'ta', 'te', 'ml', 'kn', 'mr', 'ne', 'si', 'th', 'vi', 'id', 'ms', 'tl', 'km', 'lo', 'my', 'mn', 'ka',
  'hy', 'az', 'kk', 'uz', 'ky', 'tg', 'tk', 'ps', 'sw', 'am', 'so', 'ha', 'yo', 'ig', 'wo', 'ln', 'rw', 'mg', 'zu',
  'xh', 'af', 'ti', 'om', 'ff', 'bm', 'eo', 'la', 'ht', 'yi',
];

/** Names some browsers (Chromium among them) do not know. Used only when Intl has none. */
const FALLBACK: Record<string, Record<Lang, string>> = {
  ary: { en: 'Moroccan Arabic', fr: 'Arabe marocain' },
  zgh: { en: 'Standard Moroccan Tamazight', fr: 'Amazighe standard marocain' },
  kab: { en: 'Kabyle', fr: 'Kabyle' },
  shi: { en: 'Tachelhit', fr: 'Tachelhit' },
  tzm: { en: 'Central Atlas Tamazight', fr: 'Amazighe de l’Atlas central' },
  ff: { en: 'Fula', fr: 'Peul' },
};

/** Other words people search with. */
const ALIASES: Record<string, string[]> = {
  ary: ['Darija', 'Arabe dialectal'],
  zgh: ['Tamazight', 'Amazigh', 'Berbère', 'Berber'],
  tzm: ['Tamazight', 'Amazigh', 'Berbère', 'Berber'],
  shi: ['Chleuh', 'Tashelhit', 'Amazigh', 'Berbère'],
  kab: ['Berbère', 'Berber', 'Amazigh'],
  ff: ['Fulfulde', 'Pulaar', 'Fulani'],
};

const cache = new Map<Lang, Map<string, string>>();

function names(lang: Lang): Map<string, string> {
  let map = cache.get(lang);
  if (map) return map;
  map = new Map();
  let display: Intl.DisplayNames | null;
  try {
    display = new Intl.DisplayNames([lang], { type: 'language', fallback: 'none' });
  } catch {
    display = null;
  }
  for (const code of CODES) {
    const name = display?.of(code) || FALLBACK[code]?.[lang];
    // French writes language names in lower case; on a CV they start with a capital.
    if (name) map.set(code, name.charAt(0).toLocaleUpperCase(lang) + name.slice(1));
  }
  cache.set(lang, map);
  return map;
}

/** The language name in the CV language: "Anglais" for a French CV, "English" for an English one. */
export function languageName(code: string, lang: Lang): string {
  return names(lang).get(code) ?? code;
}

/**
 * Suggestions for a language field. The search works in French and English, ignoring accents
 * and case; the value is always written in the CV language.
 */
export function searchLanguages(query: string, cvLang: Lang): Suggestion[] {
  const other: Lang = cvLang === 'fr' ? 'en' : 'fr';
  const shown = names(cvLang);
  const alt = names(other);
  const codes = CODES.filter((c) => shown.has(c));
  const ranked = rankSuggestions(codes, query, (c) => [shown.get(c)!, alt.get(c) ?? '', c, ...(ALIASES[c] ?? [])]);
  return ranked.map((c) => {
    const value = shown.get(c)!;
    const otherName = alt.get(c);
    return { value, detail: otherName && fold(otherName) !== fold(value) ? otherName : undefined };
  });
}
