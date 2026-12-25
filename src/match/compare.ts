// Compares a CV with the text of a job ad, with plain rules: no server, no score. It finds the
// words of terms.ts in the ad, then looks for them in the CV, and lists the other words the ad
// repeats. It only reads the CV.
import type { StepId } from '../cv/checks';
import type { CV, ListSection, SectionId } from '../cv/types';
import { CONTEXTS, TERMS, type Context, type TermDef, type TermKind } from './terms';

export interface Token {
  raw: string;
  stem: string;
  start: number;
  end: number;
}

/** Lower case, without accents or ligatures. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .replace(/ß/g, 'ss')
    .toLowerCase();
}

/** Simple plurals: "skills" and "skill", "réseaux" and "réseau" give the same stem. */
export function stem(word: string): string {
  if (word.length >= 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  if (word.length >= 4 && /eu?x$/.test(word)) return word.slice(0, -1);
  return word;
}

// ".NET", "C++" and "C#" keep their symbols; everything else splits on what is not a letter or digit.
const TOKEN_RE = /(?<![\p{L}\p{N}])\.net\b|[\p{L}\p{N}]+(?:\+\+|#(?![\p{L}\p{N}]))?/giu;

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    const raw = m[0];
    let word = fold(raw);
    if (word === 'c++') word = 'cpp';
    else if (word === 'c#') word = 'csharp';
    else if (word === '.net') word = 'dotnet';
    else word = word.replace(/[+#]+$/, '');
    out.push({ raw, stem: stem(word), start: m.index, end: m.index + raw.length });
  }
  return out;
}

/** Small words left out when matching, so "gestion des projets" matches "gestion de projet". */
const DROP = new Set(['de', 'des', 'du', 'd', 'la', 'le', 'les', 'l', 'of', 'the', 'a', 'an', 'en', 'et', 'and', 's', 'au', 'aux', 'un', 'une']);

const stems = (text: string) => tokenize(text).map((t) => t.stem);

interface Variant {
  term: TermDef;
  seq: string[];
}

const CONTEXT_STEMS = Object.fromEntries(
  Object.entries(CONTEXTS).map(([k, words]) => [k, new Set(stems(words))]),
) as Record<Context, Set<string>>;

/** Spellings by their first word, longest first, so "React Native" wins over "React". */
const INDEX = new Map<string, Variant[]>();
for (const term of TERMS) {
  for (const spelling of term.spellings) {
    const seq = stems(spelling).filter((s) => !DROP.has(s));
    if (!seq.length) continue;
    const list = INDEX.get(seq[0]!) ?? [];
    list.push({ term, seq });
    INDEX.set(seq[0]!, list);
  }
}
for (const list of INDEX.values()) list.sort((a, b) => b.seq.length - a.seq.length);
/** Words of the list: never shown as unknown tools, even where their options refused them. */
const KNOWN = new Set([...INDEX.values()].flat().filter((v) => v.seq.length === 1).map((v) => v.seq[0]!));

interface Hit {
  term: TermDef;
  tokens: Token[];
}

/** One-word spellings with options: the capital letter, the context and the characters around it. */
function allowed(term: TermDef, token: Token, unit: Token[], source: string, extra: Set<string>): boolean {
  if (term.caps === 'caps' && !/\p{Lu}/u.test(token.raw)) return false;
  if (term.caps === 'upper' && (token.raw !== token.raw.toUpperCase() || !/\p{Lu}/u.test(token.raw))) return false;
  if (term.caps !== 'none' || term.ctx) {
    // "C'est", "R&D", "Go-to" and "R.H." are not the language.
    const before = source[token.start - 1] ?? ' ';
    const after = source[token.end] ?? ' ';
    if (token.raw.length <= 2 && ("'’&-".includes(before) || "'’&-".includes(after) || (after === '.' && /\p{L}/u.test(source[token.end + 1] ?? '')))) return false;
  }
  if (term.ctx) {
    const words = CONTEXT_STEMS[term.ctx];
    if (!unit.some((t) => t !== token && words.has(t.stem)) && ![...extra].some((s) => words.has(s))) return false;
  }
  return true;
}

/**
 * The terms in one unit of text (a sentence of the ad, or a CV field). `relax` drops the options
 * for fields that are lists of skills, where "R" or "react" can only mean the skill.
 */
function findTerms(source: string, relax: boolean, extra = new Set<string>()): { hits: Hit[]; used: Set<Token>; tokens: Token[] } {
  const tokens = tokenize(source);
  const stream = tokens.filter((t) => !DROP.has(t.stem));
  const hits: Hit[] = [];
  const used = new Set<Token>();
  for (let i = 0; i < stream.length; ) {
    let length = 0;
    for (const v of INDEX.get(stream[i]!.stem) ?? []) {
      const n = v.seq.length;
      if (i + n > stream.length || v.seq.some((s, k) => stream[i + k]!.stem !== s)) continue;
      if (n === 1 && v.term.notBefore.includes(stream[i + 1]?.stem ?? '')) continue;
      if (n === 1 && !relax && !allowed(v.term, stream[i]!, tokens, source, extra)) continue;
      const span = stream.slice(i, i + n);
      if (v.term.kind !== 'x') hits.push({ term: v.term, tokens: span });
      span.forEach((t) => used.add(t));
      length = n;
      break;
    }
    i += length || 1;
  }
  return { hits, used, tokens };
}

// ---------------------------------------------------------------------------------------------
// The job ad: what to leave out

/** "Qui sommes-nous ?" becomes "qui sommes nous". */
function plain(text: string): string {
  return fold(text)
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const IGNORE_HEADINGS = [
  'a propos', 'a propos de nous', 'a propos de l entreprise', 'qui sommes nous', 'l entreprise', 'entreprise', 'la societe',
  'notre societe', 'presentation de l entreprise', 'presentation', 'notre histoire', 'nos valeurs', 'pourquoi nous rejoindre',
  'avantages', 'nos avantages', 'les avantages', 'ce que nous offrons', 'ce que nous vous offrons', 'nous offrons',
  'nous vous offrons', 'ce que nous proposons', 'nous proposons', 'nous vous proposons', 'ce que l on vous propose',
  'ce que nous vous proposons', 'remuneration', 'salaire', 'remuneration et avantages', 'conditions', 'conditions de travail',
  'informations complementaires', 'infos pratiques', 'informations pratiques', 'processus de recrutement',
  'deroulement du recrutement', 'process de recrutement', 'diversite', 'diversite et inclusion', 'mentions legales', 'rgpd',
  'contrat', 'type de contrat', 'lieu', 'lieu de travail', 'localisation', 'date de debut', 'date de prise de poste', 'horaires',
  'pour postuler', 'comment postuler', 'candidature', 'statut', 'duree', 'temps de travail',
  'about us', 'about the company', 'about', 'who we are', 'our company', 'the company', 'company', 'company description',
  'our story', 'our values', 'why join us', 'why us', 'why work with us', 'what we offer', 'we offer', 'benefits', 'perks',
  'perks and benefits', 'benefits and perks', 'compensation', 'compensation and benefits', 'salary', 'pay', 'pay and benefits',
  'recruitment process', 'hiring process', 'interview process', 'our process', 'equal opportunity', 'equal opportunities',
  'equal opportunity employer', 'diversity', 'diversity and inclusion', 'diversity equity and inclusion', 'legal', 'privacy',
  'gdpr', 'contract', 'contract type', 'job type', 'location', 'work location', 'start date', 'schedule', 'hours',
  'working hours', 'how to apply', 'to apply', 'application process', 'additional information', 'other information',
];

const KEEP_HEADINGS = [
  'missions', 'mission', 'vos missions', 'les missions', 'votre mission', 'missions principales', 'vos principales missions',
  'le poste', 'poste', 'description du poste', 'descriptif du poste', 'votre role', 'role', 'vos responsabilites',
  'responsabilites', 'profil', 'votre profil', 'profil recherche', 'le profil', 'le profil recherche', 'competences',
  'competences requises', 'competences recherchees', 'savoir faire', 'savoir etre', 'qualites', 'qualites requises',
  'un plus', 'les plus', 'atouts', 'experience', 'formation', 'vos taches', 'taches', 'activites', 'vos activites',
  'environnement technique', 'stack technique', 'outils', 'langues', 'pre requis', 'prerequis', 'ce que vous ferez',
  'ce que nous recherchons', 'ce que l on attend de vous', 'qui etes vous', 'vous', 'description',
  'the role', 'role description', 'about the role', 'about the job', 'job description', 'the job', 'the position',
  'responsibilities', 'key responsibilities', 'your responsibilities', 'main responsibilities', 'what you will do',
  'what you ll do', 'duties', 'main duties', 'key duties', 'your role', 'profile', 'your profile', 'about you', 'who you are',
  'requirements', 'requirements and qualifications', 'qualifications', 'skills', 'skills and experience',
  'key skills', 'essential', 'desirable', 'nice to have', 'bonus', 'bonus points', 'must have', 'must haves',
  'what we are looking for', 'what we re looking for', 'you have', 'you are', 'tasks', 'tech stack', 'stack', 'tools',
  'languages', 'experience and skills', 'education', 'what you bring', 'what you ll bring', 'what you will bring',
];

const IGNORE_SET = new Set(IGNORE_HEADINGS);
const KEEP_SET = new Set(KEEP_HEADINGS);

/** 'keep' or 'ignore' for a known heading, or null. Longer headings only match by their start. */
function headingMode(text: string, withColon: boolean): 'keep' | 'ignore' | null {
  const n = plain(text);
  const words = n.split(' ').length;
  if (!n || words > 7 || /[.!?]$/.test(text.trim())) return null;
  if (IGNORE_SET.has(n)) return 'ignore';
  if (KEEP_SET.has(n)) return 'keep';
  for (const [set, mode] of [[KEEP_HEADINGS, 'keep'], [IGNORE_HEADINGS, 'ignore']] as const) {
    if (set.some((k) => (withColon || k.includes(' ')) && n.startsWith(`${k} `))) return mode;
  }
  return null;
}

// Sentences about the company, the pay and benefits, the application or the law.
const NOISE = [
  'mutuelle', 'ticket restaurant', 'tickets restaurant', 'titre restaurant', 'titres restaurant', 'carte restaurant', 'rtt',
  'prime', 'primes', '13e mois', '13eme mois', 'treizieme mois', 'interessement', 'salaire', 'remuneration', 'smic', 'brut',
  'conges payes', 'teletravail', 'comite d entreprise', 'cse', 'avantages', 'remboursement', 'navigo', 'salle de sport',
  'lettre de motivation', 'envoyez', 'envoyer votre', 'postulez', 'postuler', 'candidature', 'processus de recrutement',
  'entretien avec', 'leader mondial', 'leader europeen', 'leader francais', 'leader du', 'leader de', 'leader sur',
  'numero 1', 'n 1 du', 'n 1 de', 'notre groupe', 'notre entreprise', 'notre societe', 'notre marque', 'notre mission',
  'nos valeurs', 'rejoignez nous', 'rejoignez notre', 'rejoignez une', 'rejoindre notre', 'rejoindre une', 'nous sommes un', 'nous sommes une', 'nous sommes le',
  'nous sommes la', 'present dans', 'presents dans', 'implante', 'implantee', 'egalite des chances', 'situation de handicap',
  'travailleurs handicapes', 'rqth', 'handicap', 'rgpd', 'donnees personnelles', 'conformement', 'discrimination', 'type de contrat', 'date de debut', 'poste base', 'poste a pourvoir', 'a pourvoir',
  'health insurance', 'dental', 'vision insurance', '401 k', 'pension', 'retirement', 'stock options', 'paid time off', 'pto',
  'holiday allowance', 'annual leave', 'vacation days', 'salary', 'annual bonus', 'performance bonus', 'bonus scheme',
  'competitive pay', 'competitive salary', 'remote work', 'hybrid work', 'gym', 'cycle to work', 'employee discount',
  'staff discount', 'cover letter', 'send your', 'apply now', 'apply today', 'to apply', 'click apply', 'world leader',
  'market leader', 'global leader', 'leader in', 'leading provider', 'our group', 'our company', 'our brand', 'our mission',
  'our values', 'join us', 'join our', 'we are a', 'we are an', 'we are the', 'we re a', 'we re an', 'we are proud',
  'equal opportunity', 'equal opportunities', 'without regard', 'regardless of', 'disability', 'disabilities',
  'reasonable accommodation', 'gdpr', 'personal data', 'privacy', 'visa sponsorship', 'right to work', 'job type', 'contract type', 'based in', 'located in', 'pay range', 'per hour', 'per annum', 'de l heure',
].map((p) => ` ${plain(p)} `);

const NOISE_RE = [
  /[€$£]/,
  /\b\d+\s?k\b/i,
  /\beuros?\b/i,
  /\b(fondee?s?|creee?s?|founded|established|depuis|since)\s+(en\s+|in\s+)?(18|19|20)\d\d\b/i,
  /\b\d[\d\s.,]*\s*(collaborateurs|collaboratrices|salaries|salariés|employes|employés|employees|magasins|stores|pays|countries|sites|agences|restaurants|boutiques|filiales|offices|bureaux|locations|hotels|hôtels)\b/i,
];

function isNoise(sentence: string): boolean {
  const n = ` ${plain(sentence)} `;
  return NOISE.some((p) => n.includes(p)) || NOISE_RE.some((re) => re.test(sentence));
}

export interface AdPart {
  text: string;
  /** The heading above it, used as context ("Langues" for "anglais courant"). */
  heading: string;
}

/** The parts of the ad that describe the job, and the lines left out. */
export function splitAd(text: string): { kept: AdPart[]; ignored: string[] } {
  const kept: AdPart[] = [];
  const ignored: string[] = [];
  let mode: 'keep' | 'ignore' = 'keep';
  let heading = '';
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/^[\s•·\-–—*>▪◦●○■□✓✔→#+]+/u, '').replace(/\s+$/, '');
    if (!line) continue;
    const colon = line.indexOf(':');
    let content = line;
    let lineMode = mode;
    if (colon > 0 && colon <= 60) {
      const m = headingMode(line.slice(0, colon), true);
      const rest = line.slice(colon + 1).trim();
      if (m && rest) {
        // "Lieu : Lyon" only concerns its own line.
        lineMode = m;
        content = rest;
      } else if (m) {
        mode = m;
        heading = line.slice(0, colon);
        continue;
      }
    } else {
      const m = headingMode(line, false);
      if (m) {
        mode = m;
        heading = line;
        continue;
      }
    }
    if (lineMode === 'ignore') {
      ignored.push(line);
      continue;
    }
    for (const sentence of content.split(/(?<=[.!?;])\s+/)) {
      if (!sentence.trim()) continue;
      if (isNoise(sentence)) ignored.push(sentence.trim());
      else kept.push({ text: sentence, heading: colon > 0 && content !== line ? line.slice(0, colon) : heading });
    }
  }
  return { kept, ignored };
}

// ---------------------------------------------------------------------------------------------
// The CV: where each word is

export type Area = 'headline' | 'summary' | 'experience' | 'projects' | 'education' | 'courses' | 'skills' | 'languages' | 'custom';

export interface Place {
  step: StepId;
  section?: ListSection;
  entryId?: string;
  field: string;
  area: Area;
  /** The entry's title, or a custom section's title for "custom". */
  entry: string;
  sectionTitle?: string;
  /** In a section hidden from the PDF. */
  hidden: boolean;
}

interface CvField extends Place {
  text: string;
  /** A list of skills, where "R" or "react" can only be the skill. */
  relax: boolean;
}

export function cvFields(cv: CV): CvField[] {
  const hidden = new Set<SectionId>(cv.layout.hidden);
  const out: CvField[] = [];
  const add = (f: Omit<CvField, 'hidden'>, section: SectionId | null) => {
    if (f.text.trim()) out.push({ ...f, hidden: section !== null && hidden.has(section) });
  };
  add({ step: 'contact', field: 'headline', area: 'headline', entry: '', text: cv.contact.headline, relax: false }, null);
  add({ step: 'summary', field: 'summary', area: 'summary', entry: '', text: cv.summary, relax: false }, 'summary');
  for (const e of cv.experience) {
    const base = { step: 'experience' as const, section: 'experience' as const, entryId: e.id, area: 'experience' as const, entry: e.title || e.employer };
    add({ ...base, field: 'title', text: e.title, relax: false }, 'experience');
    add({ ...base, field: 'employer', text: e.employer, relax: false }, 'experience');
    add({ ...base, field: 'description', text: e.description, relax: false }, 'experience');
  }
  for (const p of cv.projects) {
    const base = { step: 'experience' as const, section: 'projects' as const, entryId: p.id, area: 'projects' as const, entry: p.name };
    add({ ...base, field: 'name', text: p.name, relax: false }, 'projects');
    add({ ...base, field: 'role', text: p.role, relax: false }, 'projects');
    add({ ...base, field: 'technologies', text: p.technologies, relax: true }, 'projects');
    add({ ...base, field: 'description', text: p.description, relax: false }, 'projects');
  }
  for (const s of cv.skills) {
    add({ step: 'skills', section: 'skills', entryId: s.id, field: 'name', area: 'skills', entry: s.name, text: s.name, relax: true }, 'skills');
  }
  for (const l of cv.languages) {
    add({ step: 'skills', section: 'languages', entryId: l.id, field: 'name', area: 'languages', entry: l.name, text: l.name, relax: true }, 'languages');
  }
  for (const e of cv.education) {
    const base = { step: 'education' as const, section: 'education' as const, entryId: e.id, area: 'education' as const, entry: e.degree || e.school };
    add({ ...base, field: 'degree', text: e.degree, relax: false }, 'education');
    add({ ...base, field: 'school', text: e.school, relax: false }, 'education');
    add({ ...base, field: 'description', text: e.description, relax: false }, 'education');
  }
  for (const c of cv.courses) {
    const base = { step: 'education' as const, section: 'courses' as const, entryId: c.id, area: 'courses' as const, entry: c.name };
    add({ ...base, field: 'name', text: c.name, relax: false }, 'courses');
    add({ ...base, field: 'institution', text: c.institution, relax: false }, 'courses');
    add({ ...base, field: 'description', text: c.description, relax: false }, 'courses');
  }
  for (const e of cv.custom) {
    const sectionTitle = cv.customSections.find((s) => s.id === e.sectionId)?.title ?? '';
    const base = { step: 'sections' as const, section: 'custom' as const, entryId: e.id, area: 'custom' as const, entry: e.title, sectionTitle };
    const key: SectionId = `custom:${e.sectionId}`;
    add({ ...base, field: 'title', text: e.title, relax: false }, key);
    add({ ...base, field: 'subtitle', text: e.subtitle, relax: false }, key);
    add({ ...base, field: 'description', text: e.description, relax: false }, key);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Repeated words

const STOP = new Set(
  stems(`
  avec pour dans sur par vous nous votre vos notre nos leur leurs elle elles ils sont etre avoir sera serez seront etes
  avez aurez fait faire faites tous tout toute toutes plus moins tres bien bon bonne bonnes bons ainsi aussi alors comme
  dont entre chez sans sous vers afin selon lors cette ceux celle cela ceci quel quelle quels quelles chaque autre autres
  meme memes deja encore toujours jamais souvent etc notamment egalement entre depuis pendant avant apres ensuite puis
  mais donc car qui que quoi ou ni oui non peut peuvent pouvez pourrez pourra doit doivent devez devrez devra savoir
  souhaitez souhaite souhaitons recherchons recherche cherchons cherche rejoindre rejoignez accompagner participer
  assurer assurez assurerez realiser realisez realiserez gerer gerez gererez mettre mettez contribuer contribuez
  poste postes candidat candidate candidats candidates profil profils mission missions entreprise entreprises societe
  equipe equipes travail travailler travaillez emploi emplois job jobs role roles experience experiences annee annees ans
  mois jour jours semaine heure heures niveau minimum maximum idealement ideal idealement fort forte forts fortes
  bonne capacite capacites connaissance connaissances maitrise maitriser competence competences qualite qualites
  outil outils environnement activite activites service services client clients produit produits ensemble cadre
  sein place temps type nouveau nouvelle nouveaux nouvelles grand grande grands grandes petit petite premier premiere
  h f x hf fh homme femme possible necessaire requis requise souhaitee appreciee apprecie atout plus idealement
  with for from your our their they them this that these those will would should could can may must have has had
  are was were been being into onto over under about across within without upon also just only very more most such
  each every other some any all both either neither than then when where which while who whom whose what why how
  you we us his her its it's ability able strong good great excellent well new working work team teams role roles job
  jobs candidate candidates position positions company companies business experience experienced years year month months
  day days week weeks hour hours including include includes based help helping ensure ensuring provide providing make
  making take taking support supporting skills skill knowledge understanding looking join part across like within
  people person someone ideal ideally plus bonus required requirement requirements preferred desirable essential
  responsible responsibilities duty duties task tasks level minimum etc using use used need needs needed want
  `),
);

// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Negative sentences: "We don't need Java", "Kotlin not required", "pas besoin de permis"

const NEG_BEFORE = new Set(['not', 'no', 'never', 'without', 'nor', 'neither', 't', 'dont', 'pas', 'aucun', 'aucune', 'sans', 'jamais', 'ni']);
const NEG_AFTER = new Set(['required', 'needed', 'necessary', 'essential', 'mandatory', 'requis', 'requise', 'exige', 'exigee', 'obligatoire', 'necessaire', 'indispensable', 'demande', 'demandee']);
// "Not only… but also" is positive.
const NOT_ONLY = /\b(not only|not just|non seulement|pas seulement|pas uniquement|pas que)\b/;
const CLAUSE_END = /[,;:.!?()\n]|\b(but|mais|however|cependant|whereas|alors que)\b/gi;

/** True when the words around a term say it is not asked for. */
function isNegated(source: string, tokens: Token[], span: Token[]): boolean {
  const start = span[0]!.start;
  const end = span[span.length - 1]!.end;
  let clauseStart = 0;
  for (const m of source.slice(0, start).matchAll(CLAUSE_END)) clauseStart = m.index + m[0].length;
  const rest = source.slice(end);
  const next = rest.search(CLAUSE_END);
  const clauseEnd = next < 0 ? source.length : end + next;
  const words = (list: Token[]) => list.map((t) => fold(t.raw));
  const before = words(tokens.filter((t) => t.start >= clauseStart && t.end <= start).slice(-8));
  if (NOT_ONLY.test(before.join(' '))) return false;
  if (before.some((w) => NEG_BEFORE.has(w))) return true;
  const after = words(tokens.filter((t) => t.start >= end && t.end <= clauseEnd).slice(0, 5));
  return after.some((w, n) => (w === 'not' || w === 'pas' || w === 'non') && after.slice(n + 1, n + 3).some((x) => NEG_AFTER.has(x)));
}

// ---------------------------------------------------------------------------------------------
// Tools that are not in the list: "Livewire", "PHPUnit", "Fly.io"

const NOT_NAMES = new Set(
  stems(`
  lundi mardi mercredi jeudi vendredi samedi dimanche monday tuesday wednesday thursday friday saturday sunday
  janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre january february march april
  june july august september october november december
  paris lyon marseille toulouse nice nantes montpellier strasbourg bordeaux lille rennes reims toulon grenoble dijon angers
  nimes villeurbanne clermont havre tours limoges amiens annecy perpignan metz besancon orleans rouen mulhouse caen nancy
  brest poitiers avignon versailles nanterre boulogne courbevoie bruxelles brussels liege anvers antwerp gand ghent namur
  geneve geneva lausanne zurich bale basel berne luxembourg montreal quebec ottawa toronto vancouver casablanca rabat
  marrakech tanger fes agadir alger oran tunis sfax dakar abidjan london manchester birmingham leeds liverpool bristol
  sheffield glasgow edinburgh cardiff belfast newcastle nottingham leicester brighton oxford cambridge dublin cork
  york boston chicago seattle austin denver atlanta miami dallas houston berlin munich hamburg madrid barcelona lisbon
  lisbonne rome milan amsterdam rotterdam
  france belgique suisse canada maroc algerie tunisie senegal europe england scotland wales ireland germany spain italy
  remote hybrid group groupe ltd limited inc sas sarl gmbh labs team equipe
  `),
);
const TOOL_CUES = new Set(stems('logiciel outil software tool plateforme platform appli application app framework librairie library langage language module solution crm erp suite'));
const PLACE_CUES = new Set(['chez', 'at', 'join', 'rejoins', 'rejoignez', 'a', 'near', 'pres', 'based', 'located', 'in', 'mr', 'mrs', 'ms', 'mme', 'madame', 'monsieur', 'dr']);
const PERSON_NEXT = new Set(['from', 'who', 'qui', 'will', 'va', 'sera', 'says', 'dit']);
const PERSON_ROLE = new Set(['our', 'notre', 'votre', 'your', 'the', 'la', 'le', 'head', 'lead', 'ceo', 'cto', 'manager', 'responsable', 'directeur', 'directrice', 'fondateur', 'fondatrice', 'founder']);
const DOTTED = /(?<![\p{L}\p{N}.])[\p{L}][\p{L}\p{N}]*\.(?:io|js|ts|dev|app|sh|so|py|rb|css)\b/gu;

const capitalised = (t: Token) => /^\p{Lu}/u.test(t.raw);
/** Small words inside a name: "Épicerie du Coin", "Miellerie des Coteaux". */
const NAME_LINKS = new Set(['de', 'des', 'du', 'd', 'la', 'le', 'les', 'l', 'of', 'the']);

interface Candidate {
  label: string;
  key: string;
}

/**
 * Words that look like a tool: an inner capital (PHPUnit), letters and digits (EC2), a dotted
 * name (Fly.io), or a capital in the middle of a sentence when the ad is about tools, the word
 * stands in a list next to a known tool, or follows "logiciel". Names of companies, places,
 * people, days and months, and the first word of a sentence, are left out.
 */
function toolCandidates(source: string, tokens: Token[], used: Set<Token>, toolInPart: boolean, toolAd: boolean): Candidate[] {
  const out: Candidate[] = [];
  const taken = new Set<Token>();
  for (const m of source.matchAll(DOTTED)) {
    const inside = tokens.filter((t) => t.start >= m.index && t.end <= m.index + m[0].length);
    if (inside.some((t) => used.has(t))) continue;
    inside.forEach((t) => taken.add(t));
    out.push({ label: m[0], key: fold(m[0]) });
  }
  const gap = (a: Token, b: Token) => source.slice(a.end, b.start);
  // A list: at least two separators, counting "and", "et", "or" and "ou".
  const lists = (source.match(/[,;/|]|\s(?:et|and|ou|or)\s/g) ?? []).length >= 2;
  tokens.forEach((t, i) => {
    if (used.has(t) || taken.has(t) || DROP.has(t.stem) || /^\d+$/.test(t.raw)) return;
    const letters = (t.raw.match(/\p{L}/gu) ?? []).length;
    // "8pm", "35h" and "2x8" start with a digit: times and counts, not tools.
    const strong = (/\p{Ll}/u.test(t.raw) && /.\p{Lu}/u.test(t.raw)) || (letters >= 2 && /\d/.test(t.raw) && /^\p{L}/u.test(t.raw));
    const prev = tokens[i - 1];
    const start = !prev || /[\n.!?•·]/.test(gap(prev, t));
    if (!strong && (!capitalised(t) || start)) return;
    if (NOT_NAMES.has(t.stem) || STOP.has(t.stem) || KNOWN.has(t.stem)) return;
    // A name of several capitalised words ("Example Labs", "Épicerie du Coin") is a company or a place.
    const neighbour = (j: number, step: number): Token | undefined => {
      const n = tokens[j];
      const between = n && (step > 0 ? gap(tokens[j - 1]!, n) : gap(n, tokens[j + 1]!));
      if (!n || !/^\s+$/.test(between ?? '')) return undefined;
      return NAME_LINKS.has(n.stem) ? neighbour(j + step, step) : n;
    };
    const named = [neighbour(i - 1, -1), neighbour(i + 1, 1)].some((n) => n && capitalised(n));
    const next = tokens[i + 1];
    const person =
      (next && PERSON_NEXT.has(fold(next.raw)) && /^\s+$/.test(gap(t, next))) ||
      (next && PERSON_ROLE.has(fold(next.raw)) && /^\s*,\s*$/.test(gap(t, next)));
    const before = [tokens[i - 1], tokens[i - 2]].filter((x): x is Token => Boolean(x));
    const place = prev ? PLACE_CUES.has(fold(prev.raw)) : false;
    if (!strong && (named || person || place)) return;
    const allCaps = t.raw === t.raw.toUpperCase();
    const segment = source.slice(0, t.start).split(/[,;/|(]|\s(?:et|and|ou|or)\s/).pop()!.trim().split(/\s+/).filter(Boolean).length <= 2;
    const inList = lists && segment && toolInPart;
    const cue = before.some((x) => TOOL_CUES.has(x.stem));
    if (strong || inList || cue || (toolAd && !allCaps)) out.push({ label: t.raw, key: t.stem });
  });
  return out;
}

// ---------------------------------------------------------------------------------------------

export interface TermResult {
  id: string;
  /** The term's name in the CV's language, used when adding it to the skills. */
  label: string;
  kind: TermKind;
  /** How many times the ad mentions it. */
  count: number;
  places: Place[];
}

export interface WordResult {
  id: string;
  label: string;
  count: number;
  /** Looks like a tool that is not in the list, rather than a repeated word. */
  tool: boolean;
  places: Place[];
}

export interface Comparison {
  found: TermResult[];
  missing: TermResult[];
  /** Words that are not in the list: tools found by their spelling, and words the ad repeats. Less certain. */
  words: WordResult[];
  /** Lines of the ad left out: company, benefits, legal and application text. */
  ignored: string[];
  /** Sentences that say a term is not asked for ("Java not required"). */
  negated: string[];
}

const placeKey = (p: Place) => `${p.entryId ?? p.area}.${p.field}`;

function addPlace(map: Map<string, Place[]>, key: string, place: Place) {
  const list = map.get(key) ?? [];
  if (!list.some((p) => placeKey(p) === placeKey(place))) list.push(place);
  map.set(key, list);
}

export function compare(cv: CV, ad: string): Comparison {
  const { kept, ignored } = splitAd(ad);

  const terms = new Map<string, { term: TermDef; count: number; first: number }>();
  const words = new Map<string, { count: number; first: number; forms: Map<string, number> }>();
  const negated: string[] = [];
  const parts: Array<{ text: string; tokens: Token[]; used: Set<Token>; tools: number }> = [];
  let order = 0;
  for (const part of kept) {
    const { hits, used, tokens } = findTerms(part.text, false, new Set(stems(part.heading)));
    let tools = 0;
    for (const hit of hits) {
      if (isNegated(part.text, tokens, hit.tokens)) {
        if (!negated.includes(part.text.trim())) negated.push(part.text.trim());
        continue;
      }
      if (hit.term.kind === 'tool') tools += 1;
      const entry = terms.get(hit.term.id) ?? { term: hit.term, count: 0, first: order++ };
      entry.count += 1;
      terms.set(hit.term.id, entry);
    }
    parts.push({ text: part.text, tokens, used, tools });
    for (const t of tokens) {
      if (used.has(t) || DROP.has(t.stem) || STOP.has(t.stem) || t.raw.length < 4 || !/\p{L}/u.test(t.raw)) continue;
      const entry = words.get(t.stem) ?? { count: 0, first: order++, forms: new Map() };
      entry.count += 1;
      entry.forms.set(t.raw, (entry.forms.get(t.raw) ?? 0) + 1);
      words.set(t.stem, entry);
    }
  }

  // Tools that are not in the list count even when they appear once.
  const toolAd = [...terms.values()].filter((e) => e.term.kind === 'tool').length >= 3;
  const tools = new Map<string, { label: string; count: number; first: number }>();
  for (const p of parts) {
    for (const c of toolCandidates(p.text, p.tokens, p.used, p.tools > 0, toolAd)) {
      const entry = tools.get(c.key) ?? { label: c.label, count: 0, first: order++ };
      entry.count += 1;
      tools.set(c.key, entry);
    }
  }

  const termPlaces = new Map<string, Place[]>();
  const stemPlaces = new Map<string, Place[]>();
  const toolPlaces = new Map<string, Place[]>();
  const toolSeqs = [...tools.keys()].map((key) => ({ key, seq: stems(key) }));
  for (const field of cvFields(cv)) {
    const { text, relax, ...place } = field;
    const { hits, tokens } = findTerms(text, relax);
    for (const hit of hits) addPlace(termPlaces, hit.term.id, place);
    for (const t of tokens) if (words.has(t.stem)) addPlace(stemPlaces, t.stem, place);
    const fieldStems = tokens.map((t) => t.stem);
    for (const { key, seq } of toolSeqs) {
      if (fieldStems.some((_, n) => seq.every((x, k) => fieldStems[n + k] === x))) addPlace(toolPlaces, key, place);
    }
  }

  const lang = cv.settings.cvLanguage;
  const results: TermResult[] = [...terms.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .map(({ term, count }) => ({
      id: term.id,
      label: lang === 'fr' ? term.fr : term.en,
      kind: term.kind as TermKind,
      count,
      places: termPlaces.get(term.id) ?? [],
    }));

  const toolResults: WordResult[] = [...tools.entries()]
    .sort(([, a], [, b]) => a.first - b.first)
    .slice(0, 10)
    .map(([key, w]) => ({ id: `t:${key}`, label: w.label, count: w.count, tool: true, places: toolPlaces.get(key) ?? [] }));
  const toolStems = new Set(toolSeqs.flatMap((x) => x.seq));

  // A word always written with a capital, such as a company or place name, is left out;
  // acronyms such as "EHPAD" stay.
  const common = (forms: Map<string, number>) => [...forms.keys()].some((f) => f === f.toLowerCase() || (f === f.toUpperCase() && f.length > 1));
  const wordResults: WordResult[] = [...words.entries()]
    .filter(([s, w]) => w.count >= 2 && common(w.forms) && !toolStems.has(s))
    .sort(([, a], [, b]) => b.count - a.count || a.first - b.first)
    .slice(0, 12)
    .map(([s, w]) => {
      const forms = [...w.forms.entries()].sort((a, b) => b[1] - a[1]);
      const lower = forms.find(([f]) => f === f.toLowerCase());
      return { id: `w:${s}`, label: (lower ?? forms[0]!)[0], count: w.count, tool: false, places: stemPlaces.get(s) ?? [] };
    });

  return {
    found: results.filter((r) => r.places.length > 0),
    missing: results.filter((r) => r.places.length === 0),
    words: [...toolResults, ...wordResults],
    ignored,
    negated,
  };
}
