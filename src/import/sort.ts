// Sorts the lines of an imported CV into the editor's fields. Every line ends up in exactly one
// place: a field, a section heading, or the "unplaced" list. Words are never changed, only split
// at separators; dates become date fields. Guesses are listed in `uncertain` for the review.
import { emptyCV, newEntry, newId } from '../cv/defaults';
import type { CV, CustomSection, DateRange, LinkEntry } from '../cv/types';
import {
  BULLET,
  CONTACT_LABEL,
  DURATION_LINE,
  ITEM_SEPARATOR,
  PAGE_NUMBER,
  findDate,
  findEmail,
  findPhone,
  findUrl,
  guessLanguage,
  headingKind,
  linkKind,
  norm,
  placeConfidence,
  splitLanguage,
  splitList,
  without,
  type DateMatch,
  type HeadingKind,
} from './text';
import type { Line } from './types';

export interface Unplaced {
  id: string;
  text: string;
  /** Index of the line it comes from. */
  line: number;
  /** "Page 1 of 2" and the like: shown apart, as they are rarely wanted. */
  pageNumber?: boolean;
}

export interface Draft {
  cv: CV;
  /** Fields worth checking: "contact.fullName", "experience.<id>.title", "languages.<id>"… */
  uncertain: string[];
  unplaced: Unplaced[];
  /** Where each line went: "contact", "summary", "experience:<id>", "heading", "unplaced"… */
  origin: string[];
  linkedin: boolean;
}

type EntryKind = 'experience' | 'education' | 'projects' | 'courses' | 'custom';

interface Logical {
  text: string;
  idx: number[];
  bold: boolean;
  bullet: boolean;
  breakBefore: boolean;
  date: DateMatch | null;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const COMPANY_SUFFIX = /^(?:inc|ltd|llc|sas|sasu|sa|sarl|gmbh|corp|plc|co|eurl|bv|ag)\.?$/i;
const LINK_TYPE = /^\(?(linkedin|personal|personnel|company|entreprise|portfolio|blog|other|autre|rss)\)$/i;
const DOC_TITLE = /^(?:cv|c\.v\.|curriculum vitae|resume|résumé)$/i;

/** The most common text size, weighted by the amount of text. */
function bodySize(lines: Line[]): number {
  const weight = new Map<number, number>();
  for (const l of lines) if (l.size) weight.set(l.size, (weight.get(l.size) ?? 0) + l.text.length);
  let best = 0;
  let max = 0;
  for (const [size, w] of weight) if (w > max) [best, max] = [size, w];
  return best;
}

function looksLikeName(text: string): boolean {
  const ws = text.trim().split(/\s+/);
  return ws.length >= 1 && ws.length <= 6 && !/[\d@/:|•]/.test(text) && ws.every((w) => /^[\p{Lu}][\p{L}'’.-]*$/u.test(w) || /^(?:de|du|des|da|van|von|der|el|al|ben|bin|la|le)$/i.test(w)) && !DOC_TITLE.test(text.trim());
}

/** The name: the biggest text on the first page, or the first line that looks like a name. */
function findName(lines: Line[], body: number): { index: number; sure: boolean } {
  let best = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.page !== 1 || !l.size || l.size < body * 1.25 || words(l.text) > 6 || /[\d@]/.test(l.text) || DOC_TITLE.test(l.text.trim())) continue;
    if (headingKind(l.text)) continue;
    if (best < 0 || l.size > lines[best]!.size) best = i;
  }
  if (best >= 0) return { index: best, sure: true };
  const first = lines.slice(0, 8).findIndex((l) => !headingKind(l.text) && looksLikeName(l.text) && words(l.text) >= 2);
  return { index: first, sure: false };
}

export function sortLines(lines: Line[]): Draft {
  const all = lines.map((l) => l.text).join('\n');
  const lang = guessLanguage(all);
  const cv = emptyCV({ cvLanguage: lang, paper: 'A4', cvLanguageChosen: true });
  const origin = lines.map(() => '');
  const uncertain = new Set<string>();
  const unplaced: Unplaced[] = [];
  const linkedin = /linkedin\.com\/in\//i.test(all) && lines.some((l) => PAGE_NUMBER.test(l.text) || /^(?:top skills|principales comp[ée]tences)$/i.test(l.text.trim()));
  const body = bodySize(lines);

  const place = (line: number, text: string, extra: Partial<Unplaced> = {}) => {
    const id = newId();
    unplaced.push({ id, text, line, ...extra });
    if (!origin[line]) origin[line] = 'unplaced';
  };
  const mark = (line: number, where: string) => {
    if (!origin[line] || origin[line] === 'unplaced') origin[line] = where;
  };

  // Page numbers are kept aside first, so they never split an entry in two.
  const skip = new Set<number>();
  lines.forEach((l, i) => {
    if (PAGE_NUMBER.test(l.text)) {
      place(i, l.text.trim(), { pageNumber: true });
      skip.add(i);
    }
  });

  const name = findName(lines, body);

  /* ---- headings */
  const known: Array<{ size: number; bold: boolean }> = [];
  // A heading may wrap onto two lines in a narrow column ("Principales" / "compétences").
  const wrappedHeading = new Set<number>();
  const kinds = lines.map((l, i): HeadingKind | null => {
    if (i === name.index || skip.has(i) || wrappedHeading.has(i) || l.bullet || BULLET.test(l.text)) return null;
    let kind = headingKind(l.text);
    const next = lines[i + 1];
    if (!kind && next && !next.breakBefore && next.size === l.size && next.bold === l.bold && headingKind(`${l.text} ${next.text}`)) {
      kind = headingKind(`${l.text} ${next.text}`);
      wrappedHeading.add(i + 1);
    }
    if (kind) known.push({ size: l.size, bold: l.bold });
    return kind;
  });
  const headingStyle = known.find((k) => k.size > body * 1.04 || k.bold);
  lines.forEach((l, i) => {
    if (kinds[i] || i === name.index || skip.has(i) || wrappedHeading.has(i) || l.bullet || BULLET.test(l.text)) return;
    const t = l.text.trim();
    const plain = words(t) <= 6 && !/[\d@/:,;.!?]$|\d/.test(t) && !findEmail(t) && !findUrl(t);
    if (!plain) return;
    const sameLook = headingStyle && l.size && Math.abs(l.size - headingStyle.size) <= 0.3 && l.bold === headingStyle.bold && l.size > body * 1.04;
    const caps = /\p{L}{3}/u.test(t) && t === t.toUpperCase() && (l.bold || l.heading);
    if (sameLook || l.heading || (!headingStyle && caps)) kinds[i] = 'custom';
  });

  /* ---- sections */
  interface Section {
    kind: HeadingKind | 'header';
    title: string;
    lines: number[];
  }
  const sections: Section[] = [{ kind: 'header', title: '', lines: [] }];
  lines.forEach((l, i) => {
    if (skip.has(i)) return;
    if (i === name.index) {
      sections.push({ kind: 'header', title: '', lines: [i] });
      return;
    }
    const kind = kinds[i];
    if (kind) {
      origin[i] = 'heading';
      const title = wrappedHeading.has(i + 1) ? `${l.text.trim()} ${lines[i + 1]!.text.trim()}` : l.text.trim();
      sections.push({ kind, title: title.replace(/\s*:$/, ''), lines: [] });
      return;
    }
    if (wrappedHeading.has(i)) {
      origin[i] = 'heading';
      return;
    }
    sections[sections.length - 1]!.lines.push(i);
  });

  /* ---- contact details */
  const addLink = (url: string, line: number, label = '') => {
    const clean = url.replace(/[.,;]+$/, '');
    if (cv.links.some((l) => l.url === clean)) return cv.links.find((l) => l.url === clean)!;
    const kind = label ? 'custom' : linkKind(clean);
    const link: LinkEntry = { id: newId(), kind, label, url: clean };
    cv.links.push(link);
    mark(line, 'links');
    return link;
  };

  /** Takes emails, phones and links out of a piece of text; returns what is left. */
  const takeContact = (piece: string, line: number): string => {
    let rest = piece.trim();
    const label = CONTACT_LABEL.exec(rest);
    const labelName = label ? norm(label[0]) : '';
    if (label) rest = rest.slice(label[0].length).trim();
    let last: LinkEntry | null = null;
    for (let guard = 0; guard < 6 && rest; guard++) {
      const email = findEmail(rest);
      if (email) {
        if (!cv.contact.email) {
          cv.contact.email = email[0];
          mark(line, 'contact');
        } else if (cv.contact.email !== email[0]) place(line, email[0]);
        rest = without(rest, email.index, email[0].length);
        continue;
      }
      const url = findUrl(rest);
      if (url) {
        const before = rest.slice(0, url.index).trim();
        const customLabel = /^([\p{L}][\p{L} .]{0,20}):$/u.exec(before)?.[1];
        last = addLink(url[0], line, customLabel ?? '');
        rest = customLabel ? rest.slice(url.index + url[0].length).trim() : without(rest, url.index, url[0].length);
        continue;
      }
      const phone = findPhone(rest);
      if (phone) {
        if (!cv.contact.phone) {
          cv.contact.phone = phone[0].trim();
          mark(line, 'contact');
        } else place(line, phone[0].trim());
        rest = without(rest, phone.index, phone[0].length);
        continue;
      }
      break;
    }
    const type = LINK_TYPE.exec(rest);
    if (type && last) {
      const t = norm(type[1]!);
      if (t === 'linkedin') last.kind = 'linkedin';
      else if (t === 'personal' || t === 'personnel' || t === 'portfolio') last.kind = last.kind === 'custom' ? 'custom' : 'portfolio';
      else {
        last.kind = 'custom';
        last.label = type[1]!;
      }
      return '';
    }
    if (rest && /^(?:adresse|address|lieu|location|ville|city)$/.test(labelName) && !cv.contact.location) {
      cv.contact.location = rest;
      mark(line, 'contact');
      return '';
    }
    return rest;
  };

  const takeLocation = (text: string, line: number): boolean => {
    const conf = placeConfidence(text);
    if (!conf || cv.contact.location) return false;
    cv.contact.location = text;
    if (conf === 'maybe') uncertain.add('contact.location');
    mark(line, 'contact');
    return true;
  };

  const contactPieces = (text: string) => text.split(/\s*\t\s*|\s+[|·•▪●]\s+|\s*[|•]\s*(?=\S)/u).map((s) => s.trim()).filter(Boolean);

  /** Long addresses wrap: "linkedin.com/in/jean-" on one line, "dupont (LinkedIn)" on the next. */
  const joinWrappedLinks = (idxs: number[]): Array<{ text: string; idx: number[] }> => {
    const out: Array<{ text: string; idx: number[] }> = [];
    for (const i of idxs) {
      const text = lines[i]!.text.trim();
      const prev = out[out.length - 1];
      if (prev && (findUrl(prev.text) || findEmail(prev.text)) && /[-/._]$/.test(prev.text) && /^[\w\-/%.]+(?:\s*\([\p{L} ]+\))?$/u.test(text)) {
        prev.text += text;
        prev.idx.push(i);
      } else if (prev && findUrl(prev.text) && LINK_TYPE.test(text)) {
        prev.text += ` ${text}`;
        prev.idx.push(i);
      } else out.push({ text, idx: [i] });
    }
    return out;
  };

  const header = (idxs: number[], afterName: boolean) => {
    let headlineSlot = afterName;
    for (const { text, idx } of joinWrappedLinks(idxs)) {
      const i = idx[0]!;
      if (i === name.index) {
        cv.contact.fullName = text;
        origin[i] = 'contact';
        if (!name.sure) uncertain.add('contact.fullName');
        continue;
      }
      const leftovers = contactPieces(text).map((p) => takeContact(p, i)).filter(Boolean);
      for (const j of idx) if (!origin[j]) mark(j, origin[i] || 'contact');
      if (leftovers.length === 0) continue;
      const whole = leftovers.join(' ');
      if (!cv.contact.fullName && name.index < 0 && looksLikeName(whole) && words(whole) >= 2) {
        cv.contact.fullName = whole;
        uncertain.add('contact.fullName');
        mark(i, 'contact');
        headlineSlot = true;
        continue;
      }
      // Right under the name: the job title, sometimes followed by the city on the same line.
      const title = leftovers[0]!;
      // A line with a date ("Né le 12/03/1995") is personal information, not a job title.
      if (headlineSlot && !cv.contact.headline && words(title) <= 14 && !/[.!?]$/.test(title) && placeConfidence(title) === null && !findDate(title)) {
        cv.contact.headline = title;
        if (!afterName || !name.sure) uncertain.add('contact.headline');
        mark(i, 'contact');
        leftovers.shift();
      }
      headlineSlot = false;
      for (const left of leftovers) {
        if (takeLocation(left, i)) continue;
        if (words(left) >= 12 && !cv.summary) {
          cv.summary = left;
          uncertain.add('summary');
          mark(i, 'summary');
          continue;
        }
        place(i, left);
      }
    }
  };

  const contact = (idxs: number[]) => {
    for (const { text, idx } of joinWrappedLinks(idxs)) {
      const i = idx[0]!;
      const leftovers = contactPieces(text).map((p) => takeContact(p, i)).filter(Boolean);
      for (const left of leftovers) if (!takeLocation(left, i)) place(i, left);
      for (const j of idx) if (!origin[j]) mark(j, origin[i] || 'contact');
    }
  };

  /* ---- paragraphs and lists */

  /** Lines a PDF wrapped are joined back, so each item or sentence is whole again. */
  const logical = (idxs: number[]): Logical[] => {
    const out: Logical[] = [];
    for (const i of idxs) {
      const l = lines[i]!;
      const bullet = l.bullet || BULLET.test(l.text);
      const prev = out[out.length - 1];
      const prevLine = prev ? lines[prev.idx[prev.idx.length - 1]!]! : null;
      if (prev && prevLine && prevLine.full && !bullet && !l.breakBefore && l.page === prevLine.page && Math.abs(l.size - prevLine.size) < 0.6 && l.bold === prevLine.bold) {
        prev.text += /\p{L}-$/u.test(prev.text) ? l.text : ` ${l.text}`;
        prev.idx.push(i);
        continue;
      }
      if (prev && prevLine && prevLine.full && !bullet && !l.breakBefore && l.page !== prevLine.page && prev.bullet && Math.abs(l.size - prevLine.size) < 0.6 && l.bold === prevLine.bold) {
        prev.text += ` ${l.text}`;
        prev.idx.push(i);
        continue;
      }
      out.push({ text: l.text, idx: [i], bold: l.bold, bullet, breakBefore: l.breakBefore, date: null });
    }
    return out;
  };

  const stripBullet = (s: string) => s.replace(BULLET, '').trim();

  const summary = (idxs: number[]) => {
    const text = logical(idxs).map((l) => stripBullet(l.text)).join('\n');
    cv.summary = cv.summary ? `${cv.summary}\n${text}` : text;
    for (const i of idxs) mark(i, 'summary');
  };

  const listItems = (text: string, keepLabels: boolean): string[] => {
    const t = stripBullet(text);
    // "Langages : Python, Java" stays whole, so its label is kept.
    if (keepLabels && /^[^:]{1,30}\s?:\s/.test(t) && !/https?:/.test(t)) return [t];
    return t.split(ITEM_SEPARATOR).flatMap(splitList).map((s) => s.trim()).filter(Boolean);
  };

  /** List lines, with a line that wrapped inside parentheses joined to the next: "Anglais (Capacité" / "professionnelle)". */
  const listLines = (idxs: number[]): Array<{ text: string; idx: number[] }> => {
    const out: Array<{ text: string; idx: number[] }> = [];
    for (const i of idxs) {
      const prev = out[out.length - 1];
      const open = (s: string) => (s.match(/\(/g) ?? []).length > (s.match(/\)/g) ?? []).length;
      if (prev && open(prev.text)) {
        prev.text += ` ${lines[i]!.text}`;
        prev.idx.push(i);
      } else out.push({ text: lines[i]!.text, idx: [i] });
    }
    return out;
  };

  const skills = (idxs: number[]) => {
    for (const { text, idx } of listLines(idxs)) {
      for (const name of listItems(text, true)) cv.skills.push({ id: newId(), name });
      for (const i of idx) mark(i, 'skills');
    }
  };

  const languages = (idxs: number[]) => {
    for (const { text, idx } of listLines(idxs)) {
      for (const i of idx) mark(i, 'languages');
      for (const item of listItems(text, false)) {
        const { name, level, guessed } = splitLanguage(item);
        const id = newId();
        cv.languages.push({ id, name, level });
        if (guessed) uncertain.add(`languages.${id}`);
      }
    }
  };

  /* ---- entries: jobs, degrees, projects, courses, custom sections */
  let lastEmployer = '';

  /** "Employer, City" or "Employer (City)": the city is split off when it looks like a place. */
  const splitPlace = (text: string): { main: string; city: string; sure: boolean } => {
    const paren = /^(.+?)\s*\(([^()]+)\)$/.exec(text);
    if (paren && placeConfidence(paren[2]!) !== null) return { main: paren[1]!, city: paren[2]!, sure: false };
    // "School, City, Country": from the first comma whose rest is surely a place, all of it is the city.
    const looksLikeCity = (s: string) => !COMPANY_SUFFIX.test(s) && /^\p{Lu}[\p{L}'’.\- ]*$/u.test(s) && words(s) <= 4;
    for (let at = text.indexOf(', '); at > 0; at = text.indexOf(', ', at + 2)) {
      const rest = text.slice(at + 2);
      if (looksLikeCity(rest.split(',')[0]!.trim()) && placeConfidence(rest) === 'sure') return { main: text.slice(0, at), city: rest, sure: true };
    }
    // Not sure, but every part after the name looks like a place name: keep them together, marked "Check".
    const pieces = text.split(', ');
    if (pieces.length >= 3 && pieces.slice(1).every(looksLikeCity)) return { main: pieces[0]!, city: pieces.slice(1).join(', '), sure: false };
    for (const sep of [', ', ' | ', ' – ', ' — ']) {
      const at = text.lastIndexOf(sep);
      if (at <= 0) continue;
      const city = text.slice(at + sep.length);
      if (!COMPANY_SUFFIX.test(city) && /^\p{Lu}[\p{L}'’.\- ]*$/u.test(city) && words(city) <= 3) {
        return { main: text.slice(0, at), city, sure: placeConfidence(city) === 'sure' };
      }
    }
    return { main: text, city: '', sure: true };
  };

  const splitTitle = (text: string): [string, string] | null => {
    for (const sep of [/\s+(?:at|chez|@)\s+/i, /\s+[–—|]\s+/, /\s+-\s+/, /,\s+/]) {
      const m = sep.exec(text);
      if (m && m.index > 0) return [text.slice(0, m.index), text.slice(m.index + m[0].length)];
    }
    return null;
  };

  const customSection = (title: string): CustomSection => {
    const found = cv.customSections.find((s) => s.title === title);
    if (found) return found;
    const s = { id: newId(), title };
    cv.customSections.push(s);
    return s;
  };

  const entries = (kind: EntryKind, idxs: number[], title: string) => {
    const section = kind === 'custom' ? customSection(title) : null;
    const items = logical(idxs);
    for (const it of items) {
      if (it.bullet) continue;
      const d = findDate(it.text);
      if (!d) continue;
      const rest = without(it.text, d.index, d.length);
      if (d.range || words(rest) <= 6) it.date = d;
    }
    const isDuration = (it: Logical) => DURATION_LINE.test(it.text);
    const short = (it: Logical) => !it.bullet && !it.date && !isDuration(it) && words(it.text) <= 14 && !/[.!?;]$/.test(it.text.trim());
    const anchors = items.map((it, k) => (it.date ? k : -1)).filter((k) => k >= 0);
    const taken = new Set<number>();
    interface Built {
      head: number[];
      date: number;
      place: number;
      body: number[];
      /** LinkedIn's total time at a company, already given by the dates. */
      durations: number[];
    }
    const built: Built[] = [];

    if (anchors.length) {
      let floor = -1;
      anchors.forEach((a, n) => {
        const next = anchors[n + 1] ?? items.length;
        const head: number[] = [];
        const durations: number[] = [];
        for (let k = a - 1; k > floor && head.length < 2; k--) {
          const it = items[k]!;
          if (taken.has(k)) break;
          if (isDuration(it)) {
            taken.add(k);
            durations.push(k);
            continue;
          }
          if (!short(it)) break;
          if (head.length === 1 && !(it.bold || it.breakBefore || k === floor + 1 || items[k - 1]?.bullet || items[k - 1]?.date)) break;
          head.unshift(k);
        }
        let k = a + 1;
        let placeAt = -1;
        if (head.length === 0) {
          while (k < next && head.length < 2 && short(items[k]!)) head.push(k++);
        } else if (k < next && short(items[k]!) && placeConfidence(items[k]!.text) !== null) placeAt = k;
        for (const h of head) taken.add(h);
        taken.add(a);
        if (placeAt >= 0) taken.add(placeAt);
        built.push({ head, date: a, place: placeAt, body: [], durations });
        floor = Math.max(a, placeAt, ...head);
      });
      // Every remaining line belongs to the entry above it; lines before the first entry stay unplaced.
      let current: Built | null = null;
      for (let k = 0; k < items.length; k++) {
        const b = built.find((x) => x.date === k);
        if (b) current = b;
        if (taken.has(k)) continue;
        if (current) current.body.push(k);
        else {
          place(items[k]!.idx[0]!, items[k]!.text);
          for (const i of items[k]!.idx) mark(i, 'unplaced');
        }
      }
    } else {
      // No dates: an entry starts at each line that is not a bullet, and bullets belong to it.
      const boldVaries = items.some((it) => it.bold) && items.some((it) => !it.bold);
      for (let k = 0; k < items.length; k++) {
        const it = items[k]!;
        const starts = !it.bullet && (!boldVaries || it.bold || kind === 'courses' || kind === 'custom');
        if (starts || built.length === 0) built.push({ head: it.bullet ? [] : [k], date: -1, place: -1, body: it.bullet ? [k] : [], durations: [] });
        else built[built.length - 1]!.body.push(k);
      }
    }

    for (const b of built) {
      const d = b.date >= 0 ? items[b.date]!.date! : null;
      const dateRest = d ? without(items[b.date]!.text, d.index, d.length) : '';
      const parts = b.head.map((k) => items[k]!.text.trim());
      if (dateRest) parts.push(dateRest);
      const placeText = b.place >= 0 ? items[b.place]!.text.trim() : '';
      const lines_ = b.body.map((k) => stripBullet(items[k]!.text));
      const range: DateRange = d
        ? { start: d.start, end: d.end, current: d.current }
        : { start: { month: '', year: '' }, end: { month: '', year: '' }, current: false };
      const firstBoldOnly = b.head.length >= 2 && items[b.head[0]!]!.bold && !items[b.head[1]!]!.bold;
      const id = newId();
      const where = section ? `custom:${section.id}` : `${kind}:${id}`;
      for (const k of [...b.durations, ...b.head, b.date, b.place, ...b.body]) if (k >= 0) for (const i of items[k]!.idx) mark(i, where);
      const flag = (field: string) => uncertain.add(`${kind}.${id}.${field}`);
      if (d && !d.range && kind !== 'courses') flag('dates');

      // The first two parts are the title and the place; anything more stays in the description.
      let first = parts[0] ?? '';
      let second = parts[1] ?? '';
      const extra = parts.slice(2);
      if (parts.length === 1 && kind !== 'courses' && kind !== 'custom') {
        const split = splitTitle(first);
        if (split) {
          [first, second] = split;
          flag(kind === 'education' ? 'school' : kind === 'projects' ? 'role' : 'employer');
        }
      } else if (parts.length >= 2 && !firstBoldOnly && !linkedin) {
        flag(kind === 'education' ? 'degree' : 'title');
      }
      const description = [...extra, ...lines_].join('\n');

      if (kind === 'experience') {
        const e = { ...newEntry('experience'), ...range, id };
        if (linkedin && b.head.length >= 2) [e.employer, e.title] = [first, second];
        else if (linkedin && b.head.length === 1 && !dateRest) {
          e.title = first;
          e.employer = lastEmployer;
          if (lastEmployer) flag('employer');
        } else {
          e.title = first;
          const p = splitPlace(second);
          e.employer = p.main;
          e.city = p.city;
          if (p.city && !p.sure) flag('city');
        }
        if (placeText) e.city = placeText;
        e.description = description;
        if (e.employer) lastEmployer = e.employer;
        cv.experience.push(e);
      } else if (kind === 'education') {
        const e = { ...newEntry('education'), ...range, id };
        if (linkedin) {
          e.school = parts[0] ?? '';
          e.degree = dateRest || (parts[1] ?? '');
        } else {
          e.degree = first;
          const p = splitPlace(second);
          e.school = p.main;
          e.city = p.city;
          if (p.city && !p.sure) flag('city');
        }
        if (placeText) e.city = placeText;
        e.description = description;
        cv.education.push(e);
      } else if (kind === 'projects') {
        const e = { ...newEntry('projects'), ...range, id };
        e.name = first;
        const pieces = second.split(/\s+·\s+/);
        const urlAt = pieces.findIndex((p) => findUrl(p)?.[0] === p.trim());
        if (urlAt >= 0) e.url = pieces.splice(urlAt, 1)[0]!.trim();
        e.role = pieces.join(' · ');
        const tech = lines_.findIndex((l) => /^technologies\s?:\s/i.test(l));
        const desc = [...extra, ...lines_];
        if (tech >= 0) {
          e.technologies = lines_[tech]!.replace(/^technologies\s?:\s/i, '');
          desc.splice(extra.length + tech, 1);
        }
        e.description = desc.join('\n');
        cv.projects.push(e);
      } else if (kind === 'courses') {
        const e = { ...newEntry('courses'), id };
        e.name = first;
        e.institution = second;
        if (d) {
          e.date = d.range && !d.current && d.end.year ? d.end : d.start;
          if (d.range) flag('dates');
        }
        e.description = [placeText, description].filter(Boolean).join('\n');
        cv.courses.push(e);
      } else {
        const e = { ...newEntry('custom'), ...range, id, sectionId: section!.id };
        e.title = first;
        e.subtitle = [second, placeText].filter(Boolean).join(', ');
        e.description = description;
        cv.custom.push(e);
      }
    }
  };

  /* ---- run */
  for (const s of sections) {
    if (s.lines.length === 0) continue;
    switch (s.kind) {
      case 'header':
        header(s.lines, s.lines[0] === name.index);
        break;
      case 'contact':
        contact(s.lines);
        break;
      case 'summary':
        summary(s.lines);
        break;
      case 'skills':
        skills(s.lines);
        break;
      case 'languages':
        languages(s.lines);
        break;
      default:
        entries(s.kind, s.lines, s.title);
    }
  }
  // A custom heading with nothing under it still keeps its title, as an empty section.
  for (const s of sections) if (s.kind === 'custom' && s.lines.length === 0) customSection(s.title);
  cv.layout.order = [...cv.layout.order, ...cv.customSections.map((s) => `custom:${s.id}` as const)];

  lines.forEach((l, i) => {
    if (!origin[i]) place(i, l.text);
  });
  return { cv, uncertain: [...uncertain], unplaced, origin, linkedin };
}
