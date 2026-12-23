import { fold, rankSuggestions, type Suggestion } from './search';
import type { Lang } from './types';

/**
 * Place suggestions from GeoNames (https://www.geonames.org, CC BY 4.0), bundled with the app
 * and split by country so only what is needed is loaded. Country names come from the browser.
 */

interface CountryFile {
  /** Regions (first-level divisions). */
  r: string[];
  /** French names of the regions, '' when the same. */
  rf?: string[];
  /** Cities, largest first: [name, region index or -1, French name?]. */
  c: Array<[string, number, string?]>;
}

const countryFiles = import.meta.glob<CountryFile>(['../data/geo/*.json', '!../data/geo/world.json'], { import: 'default' });
const worldFile = import.meta.glob<Array<[string, string, string?]>>('../data/geo/world.json', { import: 'default' });

/** The name in the CV language: "Gand" on a French CV, "Gent" otherwise. */
const shown = (name: string, french: string | undefined, lang: Lang) => (lang === 'fr' && french ? french : name);

/** France and Morocco are suggested first and loaded as soon as a place field is used. */
export const FIRST_COUNTRIES = ['FR', 'MA'];

const codeOf = (path: string) => /([A-Z]{2})\.json$/.exec(path)?.[1] ?? '';
export const COUNTRY_CODES = Object.keys(countryFiles).map(codeOf).filter(Boolean);

const loaded = new Map<string, CountryFile>();
const pending = new Map<string, Promise<CountryFile | null>>();
let world: Array<[string, string, string?]> | null = null;

function loadCountry(code: string): Promise<CountryFile | null> {
  const path = Object.keys(countryFiles).find((p) => codeOf(p) === code);
  if (!path) return Promise.resolve(null);
  let promise = pending.get(code);
  if (!promise) {
    promise = countryFiles[path]!()
      .then((data) => {
        loaded.set(code, data);
        return data;
      })
      .catch(() => null);
    pending.set(code, promise);
  }
  return promise;
}

async function loadWorld() {
  if (!world) world = await Object.values(worldFile)[0]!().catch(() => []);
  return world;
}

const regionNames = new Map<Lang, Intl.DisplayNames | null>();
export function countryName(code: string, lang: Lang): string {
  if (!regionNames.has(lang)) {
    try {
      regionNames.set(lang, new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' }));
    } catch {
      regionNames.set(lang, null);
    }
  }
  return regionNames.get(lang)?.of(code) ?? code;
}

/** Countries whose name (in French or English) starts with the text, best first. */
function countriesMatching(text: string): string[] {
  const q = fold(text);
  if (q.length < 2) return [];
  return COUNTRY_CODES.filter((code) =>
    [countryName(code, 'fr'), countryName(code, 'en')].some((n) => fold(n).startsWith(q)),
  );
}

/** Starts loading the data used by every place search. */
export function preloadPlaces(): Promise<unknown> {
  return Promise.all([...FIRST_COUNTRIES.map(loadCountry), loadWorld()]);
}

export interface PlaceOptions {
  lang: Lang;
  /** "Lyon, France" for the contact line; "Lyon" alone for the city of a job or school. */
  withCountry: boolean;
}

interface Candidate extends Suggestion {
  texts: string[];
  code: string;
}

/**
 * Suggestions for a place field: countries, regions and cities. France and Morocco come first;
 * another country's towns are loaded once its name is typed ("Gand, Belgique").
 */
export async function searchPlaces(query: string, { lang, withCountry }: PlaceOptions): Promise<Suggestion[]> {
  const parts = query.split(',').map((p) => p.trim());
  const place = parts[0] ?? '';
  const countryPart = parts.length > 1 ? parts[parts.length - 1]! : '';
  const typedCountries = countriesMatching(countryPart || place).slice(0, 3);
  const codes = [...new Set([...FIRST_COUNTRIES, ...typedCountries])];
  await Promise.all([...codes.map(loadCountry), loadWorld()]);

  const label = (name: string, code: string) => (withCountry ? `${name}, ${countryName(code, lang)}` : name);
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  const add = (c: Candidate) => {
    const key = fold(c.value);
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(c);
  };

  if (!countryPart) {
    for (const code of [...FIRST_COUNTRIES, ...COUNTRY_CODES]) {
      add({ value: countryName(code, lang), texts: [countryName(code, 'fr'), countryName(code, 'en')], code });
    }
  }
  const search = countryPart ? place : query.trim();
  for (const code of codes) {
    const file = loaded.get(code);
    if (!file) continue;
    for (const [name, r, french] of file.c) {
      const region = r >= 0 ? shown(file.r[r]!, file.rf?.[r], lang) : '';
      add({
        value: label(shown(name, french, lang), code),
        detail: joinDetail(region, withCountry ? '' : countryName(code, lang)),
        texts: french ? [name, french] : [name],
        code,
      });
    }
    file.r.forEach((region, i) => {
      const french = file.rf?.[i];
      add({ value: label(shown(region, french, lang), code), detail: countryName(code, lang), texts: french ? [region, french] : [region], code });
    });
  }
  for (const [name, code, french] of world ?? []) {
    add({ value: label(shown(name, french, lang), code), detail: withCountry ? undefined : countryName(code, lang), texts: french ? [name, french] : [name], code });
  }

  // "Gand, Belg": only places in the countries typed after the comma.
  const pool = countryPart ? candidates.filter((c) => typedCountries.includes(c.code)) : candidates;
  return rankSuggestions(pool, search, (c) => c.texts).map(({ value, detail }) => ({ value, detail }));
}

/** The first suggestions shown before anything is typed: France, Morocco and their largest cities. */
export async function browsePlaces({ lang, withCountry }: PlaceOptions): Promise<Suggestion[]> {
  await Promise.all(FIRST_COUNTRIES.map(loadCountry));
  const out: Suggestion[] = withCountry ? FIRST_COUNTRIES.map((code) => ({ value: countryName(code, lang) })) : [];
  for (const code of FIRST_COUNTRIES) {
    const file = loaded.get(code);
    for (const [name, r, french] of file?.c.slice(0, 15) ?? []) {
      const city = shown(name, french, lang);
      out.push({
        value: withCountry ? `${city}, ${countryName(code, lang)}` : city,
        detail: joinDetail(r >= 0 ? shown(file!.r[r]!, file!.rf?.[r], lang) : '', withCountry ? '' : countryName(code, lang)),
      });
    }
  }
  return out;
}

const joinDetail = (...parts: string[]) => parts.filter(Boolean).join(', ') || undefined;
