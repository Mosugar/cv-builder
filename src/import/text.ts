// Recognisers for imported text: section headings, dates, contact details and language levels,
// in French and English. They only find and split text; they never change its words.
import type { BuiltInSection, LanguageLevel, LinkKind, PartialDate } from '../cv/types';

/** Lower case, no accents, no punctuation: "Expérience professionnelle :" becomes "experience professionnelle". */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type HeadingKind = BuiltInSection | 'contact' | 'custom';

const HEADINGS: Record<HeadingKind, string[]> = {
  summary: [
    'profil', 'profile', 'summary', 'professional summary', 'resume', 'about', 'about me', 'a propos', 'a propos de moi',
    'objectif', 'objective', 'career objective', 'objectif professionnel', 'presentation', 'profil professionnel',
    'personal statement', 'synthese', 'accroche', 'qui suis je', 'career summary', 'executive summary', 'personal profile',
  ],
  experience: [
    'experience', 'experiences', 'work experience', 'professional experience', 'experience professionnelle',
    'experiences professionnelles', 'parcours professionnel', 'emplois', 'employment', 'employment history', 'work history',
    'career history', 'stages', 'internships', 'stages et experiences', 'experiences et stages', 'relevant experience',
    'experiences significatives', 'professional background', 'emploi',
  ],
  education: [
    'education', 'formation', 'formations', 'etudes', 'diplomes', 'diplomes et formations', 'formation academique',
    'parcours academique', 'cursus', 'academic background', 'education and training', 'scolarite', 'formation et diplomes',
    'formations et diplomes', 'parcours scolaire', 'qualifications', 'academic history',
  ],
  skills: [
    'competences', 'skills', 'technical skills', 'key skills', 'top skills', 'principales competences', 'competences techniques',
    'competences cles', 'savoir faire', 'outils', 'tools', 'hard skills', 'soft skills', 'qualites', 'aptitudes',
    'competences professionnelles', 'core skills', 'core competencies', 'expertise', 'informatique', 'computer skills',
    'logiciels', 'software', 'skills and tools', 'competences et outils', 'savoir etre', 'competences informatiques',
    'it skills', 'technologies',
  ],
  languages: ['langues', 'languages', 'language', 'langue', 'language skills', 'competences linguistiques', 'langues etrangeres'],
  courses: [
    'certifications', 'certification', 'certificats', 'cours', 'courses', 'licenses and certifications',
    'licences et certifications', 'formations complementaires', 'courses and certifications', 'cours et certifications',
    'trainings', 'training', 'continuing education', 'moocs',
  ],
  projects: [
    'projets', 'projects', 'personal projects', 'projets personnels', 'academic projects', 'projets academiques',
    'side projects', 'projets realises', 'projet', 'project',
  ],
  contact: [
    'contact', 'contacts', 'coordonnees', 'contact information', 'contact details', 'informations personnelles',
    'personal details', 'personal information', 'contact info',
  ],
  custom: [
    'centres d interet', 'centres d interets', 'centre d interet', 'interets', 'loisirs', 'hobbies', 'interests',
    'hobbies and interests', 'loisirs et centres d interet', 'benevolat', 'volunteering', 'volunteer experience',
    'engagement associatif', 'associations', 'vie associative', 'activites', 'activites extra professionnelles',
    'extracurricular activities', 'publications', 'honors awards', 'honors and awards', 'prix', 'distinctions',
    'prix et distinctions', 'awards', 'references', 'referees', 'divers', 'other', 'autres', 'informations complementaires',
    'additional information', 'achievements', 'patents', 'brevets', 'conferences', 'memberships', 'affiliations',
    'recommandations', 'recommendations', 'realisations', 'permis', 'driving licence', 'driving license',
  ],
};

const HEADING_INDEX = new Map<string, HeadingKind>();
for (const [kind, names] of Object.entries(HEADINGS) as Array<[HeadingKind, string[]]>) {
  for (const name of names) HEADING_INDEX.set(name, kind);
}

/** The kind of section a heading names, or null when the line is not a known heading. */
export function headingKind(text: string): HeadingKind | null {
  const t = text.trim();
  if (t.length > 50 || t.split(/\s+/).length > 6 || /[@/]|\d{3}/.test(t)) return null;
  return HEADING_INDEX.get(norm(t)) ?? null;
}

/* ------------------------------------------------------------------ dates */

const MONTH_RE =
  '(?:jan(?:v(?:ier)?|uary)?|f[ée]v(?:r(?:ier)?)?|feb(?:ruary)?|mar(?:s|ch)?|avr(?:il)?|apr(?:il)?|mai|may|juin|june?|juil(?:let)?|july?|ao[uû]t|aug(?:ust)?|sept?(?:embre|ember)?|oct(?:obre|ober)?|nov(?:embre|ember)?|d[ée]c(?:embre|ember)?)\\.?';
const YEAR_RE = '(?<!\\d)(?:19|20)\\d{2}(?!\\d)';
const DATE_RE = `(?:(?<![\\p{L}])${MONTH_RE}(?![\\p{L}])\\s*(?:de\\s+|of\\s+)?${YEAR_RE}|(?<!\\d)(?:0?[1-9]|1[0-2])\\s?[/.\\-]\\s?${YEAR_RE}|${YEAR_RE}\\s?[/\\-]\\s?(?:0[1-9]|1[0-2])(?!\\d)|${YEAR_RE})`;
const PRESENT_RE =
  "(?:present|présent|current|currently|now|today|ongoing|aujourd['’]hui|actuel(?:lement)?|ce jour|en cours|maintenant|à ce jour|a ce jour)";
const SEP_RE = "\\s*(?:[-–—~>]|→|to|until|à|au|jusqu['’]à|jusqu['’]en)\\s*";
const RANGE = new RegExp(
  `(?:(?:de|du|from|between)\\s+)?(${DATE_RE})${SEP_RE}(${DATE_RE}|${PRESENT_RE})(?![\\p{L}])`,
  'iu',
);
const SINCE = new RegExp(`(?:since|depuis|from|starting)\\s+(${DATE_RE})`, 'iu');
const SINGLE = new RegExp(DATE_RE, 'iu');
/** LinkedIn adds a duration after dates: "(2 years 3 months)", "(1 an 2 mois)". */
const DURATION = /\(?\s*(?:(?:\d+\s*(?:years?|yrs?|ans?|mois|months?|mos?)\s*)+|less than a year|moins d['’]un an)\s*\)?/iu;
export const DURATION_LINE = new RegExp(`^\\s*${DURATION.source}\\s*$`, 'iu');

const MONTH_NUMBERS: Array<[RegExp, string]> = [
  [/^jan/, '01'], [/^fe/, '02'], [/^mar/, '03'], [/^a[vp]r/, '04'], [/^ma[iy]/, '05'], [/^juin|^jun/, '06'],
  [/^jul|^juil/, '07'], [/^ao|^aug/, '08'], [/^sep/, '09'], [/^oct/, '10'], [/^nov/, '11'], [/^de/, '12'],
];

function toPartial(token: string): PartialDate {
  const t = norm(token);
  const year = /(?:19|20)\d{2}/.exec(t)?.[0] ?? '';
  const named = /^[a-z]+/.exec(t)?.[0];
  if (named) return { month: MONTH_NUMBERS.find(([re]) => re.test(named))?.[1] ?? '', year };
  const numeric = /^(\d{1,2})\s?\d{4}$/.exec(t.replace(/\s+/g, ' ')) ?? /^\d{4}\s?(\d{2})$/.exec(t);
  return { month: numeric ? numeric[1]!.padStart(2, '0') : '', year };
}

export interface DateMatch {
  start: PartialDate;
  end: PartialDate;
  current: boolean;
  /** A start and an end, rather than one date. */
  range: boolean;
  index: number;
  length: number;
}

/** The first date or date range in a text, with where it is. */
export function findDate(text: string): DateMatch | null {
  const empty = { month: '', year: '' };
  const r = RANGE.exec(text);
  if (r) {
    let length = r[0].length;
    const after = text.slice(r.index + length);
    const duration = DURATION.exec(after);
    if (duration && duration.index <= 2) length += duration.index + duration[0].length;
    const current = new RegExp(`^${PRESENT_RE}$`, 'iu').test(r[2]!);
    return { start: toPartial(r[1]!), end: current ? empty : toPartial(r[2]!), current, range: true, index: r.index, length };
  }
  const s = SINCE.exec(text);
  if (s) return { start: toPartial(s[1]!), end: empty, current: true, range: true, index: s.index, length: s[0].length };
  const one = SINGLE.exec(text);
  if (one) return { start: toPartial(one[0]), end: empty, current: false, range: false, index: one.index, length: one[0].length };
  return null;
}

/** Text left once a part is cut out, without the separators that hung on it. */
export function without(text: string, index: number, length: number): string {
  const trim = (s: string) => s.replace(/^[\s|·•,;:–—\-/()]+|[\s|·•,;:–—\-/(]+$/g, '');
  const before = trim(text.slice(0, index));
  const after = trim(text.slice(index + length).replace(/^\s*\)/, ''));
  return [before, after].filter(Boolean).join(' – ');
}

/** Words that only describe dates; they are not lost when a date becomes date fields. */
export const DATE_WORDS = new RegExp(`^(?:${MONTH_RE}|${PRESENT_RE}|de|du|from|to|since|depuis|au|à|until|years?|yrs?|ans?|mois|months?|less|than|a|year|moins|d['’]un|an|\\d+|\\(|\\))$`, 'iu');

/* ---------------------------------------------------------------- contact */

export const EMAIL = /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.[\p{L}]{2,}/u;
const TLD = '(?:com|fr|net|org|io|dev|me|co|uk|ma|be|ch|ca|eu|app|site|page|xyz|tech|info|pro|de|es|it|nl|tn|dz|sn|online|studio|design|blog)';
const URL = new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s|,;()<>]+|(?<![@\\w.])(?:[a-z0-9-]+\\.)+${TLD}(?:\\/[^\\s|,;()<>]*)?(?![\\w.@-])`,
  'i',
);

export function findEmail(text: string) {
  return EMAIL.exec(text);
}

export function findUrl(text: string) {
  const m = URL.exec(text);
  if (!m || /@/.test(text.slice(Math.max(0, m.index - 1), m.index))) return null;
  // Without "https://" or "www.", a capitalised word is a name like "ASP.NET", not an address.
  if (!/^(?:https?:\/\/|www\.)/i.test(m[0]) && /[A-Z]/.test(m[0].split('/')[0]!)) return null;
  return m;
}

/** A phone number: 9 to 15 digits, written the way people write phone numbers. */
export function findPhone(text: string) {
  const re = /(?<![\w+])(?:(?:\+|00)\d[\d\s().\-/]{7,20}\d|\(?0\d[\d\s().\-/]{7,16}\d|\(\d{3}\)\s?\d{3}[\s.-]\d{4}|\d{3}[.-]\d{3}[.-]\d{4})(?!\w)/g;
  for (const m of text.matchAll(re)) {
    const digits = m[0].replace(/\D/g, '');
    const years = m[0].split(/[\s.\-/]+/).every((g) => /^(?:19|20)\d{2}$/.test(g));
    if (digits.length >= 9 && digits.length <= 15 && !years && !RANGE.test(m[0])) return { 0: m[0], index: m.index! };
  }
  return null;
}

export function linkKind(url: string): LinkKind {
  if (/linkedin\.com/i.test(url)) return 'linkedin';
  if (/github\.com/i.test(url)) return 'github';
  return 'portfolio';
}

/** Labels written before contact details: "Tél. :", "Email:", "LinkedIn :". */
export const CONTACT_LABEL =
  /^(?:e-?mail|courriel|mail|t[ée]l(?:[ée]phone)?\.?|phone|mobile|portable|gsm|cell|adresse|address|linkedin|github|site(?: web)?|website|web|portfolio|lieu|location|ville|city)\s*:\s*/iu;

const COUNTRIES = [
  'france', 'belgique', 'belgium', 'suisse', 'switzerland', 'canada', 'maroc', 'morocco', 'algerie', 'algeria', 'tunisie',
  'tunisia', 'senegal', 'cote d ivoire', 'luxembourg', 'royaume uni', 'united kingdom', 'uk', 'england', 'angleterre',
  'scotland', 'ecosse', 'wales', 'irlande', 'ireland', 'espagne', 'spain', 'italie', 'italy', 'allemagne', 'germany',
  'portugal', 'pays bas', 'netherlands', 'etats unis', 'united states', 'usa', 'us', 'quebec', 'australia', 'australie',
  'india', 'inde', 'cameroun', 'cameroon', 'mali', 'liban', 'lebanon', 'egypte', 'egypt', 'reunion', 'guadeloupe',
  'martinique', 'monaco', 'madagascar', 'gabon', 'congo', 'benin', 'togo', 'haiti', 'new zealand',
];

// Regions, compared without accents or hyphens: "Île-de-France" and "Ile de France" are the same.
const REGIONS = [
  'ile de france', 'auvergne rhone alpes', 'provence alpes cote d azur', 'paca', 'occitanie', 'nouvelle aquitaine',
  'new aquitaine', 'hauts de france', 'grand est', 'bretagne', 'brittany', 'normandie', 'normandy', 'pays de la loire',
  'centre val de loire', 'bourgogne franche comte', 'corse', 'corsica', 'wallonie', 'wallonia', 'flandre', 'flanders',
  'bruxelles capitale', 'brussels capital', 'casablanca settat', 'rabat sale kenitra', 'marrakech safi',
  'tanger tetouan al hoceima', 'fes meknes', 'souss massa', 'oriental', 'beni mellal khenifra', 'draa tafilalet',
  'greater london', 'greater manchester', 'west midlands', 'scotland', 'wales', 'ontario', 'quebec', 'california',
  'new york', 'texas', 'bavaria', 'catalonia', 'catalogne', 'lombardy', 'lombardie',
];

/** "Lyon, France", "75011 Paris", "Paris, Île-de-France, France". Null when it does not look like a place. */
export function placeConfidence(text: string): 'sure' | 'maybe' | null {
  const t = text.trim();
  if (!t || t.length > 60 || /[@]|https?:|\d{6,}/.test(t) || t.split(/\s+/).length > 7) return null;
  const parts = norm(t).split(' ');
  const pieces = t.split(',').map(norm);
  const lastPart = pieces[pieces.length - 1] ?? '';
  if (COUNTRIES.includes(lastPart) || COUNTRIES.some((c) => c.includes(' ') && norm(t).endsWith(c))) return 'sure';
  if (pieces.some((p) => REGIONS.includes(p))) return 'sure';
  if (/\b\d{5}\s+\p{Lu}/u.test(t)) return 'sure';
  if (/^\p{Lu}[\p{L}'’.\- ]+,\s*\p{Lu}[\p{L}'’.\- ]+$/u.test(t) && parts.length <= 5) return 'maybe';
  return null;
}

/* -------------------------------------------------------------- languages */

const LEVEL_WORDS: Record<Exclude<LanguageLevel, ''>, string[]> = {
  native: ['native', 'langue maternelle', 'maternelle', 'natif', 'native', 'mother tongue', 'langue natale'],
  fluent: ['fluent', 'courant', 'couramment', 'bilingue', 'bilingual'],
  advanced: ['advanced', 'avance', 'avancee'],
  intermediate: ['intermediate', 'intermediaire'],
  basic: ['basic', 'notions', 'beginner', 'debutant', 'debutante', 'elementary', 'elementaire', 'scolaire'],
};

/** LinkedIn's fixed level names: close to ours, but not the same words, so they are marked for checking. */
const LINKEDIN_LEVELS: Array<[string, Exclude<LanguageLevel, ''>]> = [
  ['native or bilingual', 'native'],
  ['bilingue ou langue natale', 'native'],
  ['full professional', 'fluent'],
  ['capacite professionnelle complete', 'fluent'],
  ['professional working', 'advanced'],
  ['capacite professionnelle', 'advanced'],
  ['limited working', 'intermediate'],
  ['competence professionnelle limitee', 'intermediate'],
  ['elementary', 'basic'],
  ['notions', 'basic'],
];

/** "Anglais – courant", "French (Native or Bilingual)". Unknown levels stay in the name. */
export function splitLanguage(text: string): { name: string; level: LanguageLevel; guessed: boolean } {
  const m = /^(.+?)\s*(?:[–—:-]\s*|\(\s*)(.+?)\s*\)?$/u.exec(text.trim());
  if (m) {
    const words = norm(m[2]!).replace(/ proficiency$/, '');
    for (const [level, list] of Object.entries(LEVEL_WORDS) as Array<[Exclude<LanguageLevel, ''>, string[]]>) {
      if (list.includes(words)) return { name: m[1]!, level, guessed: false };
    }
    const linkedin = LINKEDIN_LEVELS.find(([w]) => w === words);
    if (linkedin) return { name: m[1]!, level: linkedin[1], guessed: true };
  }
  return { name: text.trim(), level: '', guessed: false };
}

/* ------------------------------------------------------------------ misc */

export const BULLET = /^\s*(?:[•·▪●◦○■□►▶✓✔➢➤→*]|[-–—](?=\s))\s*/u;

/** Separators between items on one line: "a · b | c", tabs, or several spaces. */
export const ITEM_SEPARATOR = /\s*\t\s*|\s+[|·•▪●]\s+|\s{3,}|\s*[|·•]\s*(?=\S)/u;

/** Splits a list line at commas and semicolons, but not inside parentheses. */
export function splitList(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === ',' || ch === ';')) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

export const PAGE_NUMBER = /^\s*(?:page\s+)?\d+\s*(?:\/|of|sur|de)\s*\d+\s*$/i;

const FR_WORDS = new Set(['et', 'de', 'des', 'les', 'le', 'la', 'du', 'en', 'pour', 'avec', 'dans', 'sur', 'une', 'un', 'au', 'aux', 'formation', 'competences', 'langues', 'experience', 'projet']);
const EN_WORDS = new Set(['and', 'the', 'of', 'to', 'for', 'with', 'in', 'on', 'a', 'an', 'at', 'skills', 'languages', 'education', 'work', 'project', 'my']);

/** French or English, from the most common small words. */
export function guessLanguage(text: string): 'fr' | 'en' {
  let fr = 0;
  let en = 0;
  for (const w of norm(text).split(' ')) {
    if (FR_WORDS.has(w)) fr++;
    if (EN_WORDS.has(w)) en++;
  }
  fr += (text.match(/[éèêàçùœ]/gi) ?? []).length * 0.3;
  return fr > en ? 'fr' : 'en';
}
