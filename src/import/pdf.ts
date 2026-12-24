import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { Extracted, Line } from './types';

interface Item {
  str: string;
  x: number;
  right: number;
  y: number;
  size: number;
  bold: boolean;
}

/** Reading more pages than this is not useful for a CV, and keeps huge files quick. */
const MAX_PAGES = 12;
const BOLD = /bold|black|heavy|semibold|demi|extrabold|-bd\b|,bd\b/i;

/** Options to open a PDF with: font names are kept, so bold text can be recognised. */
export const PDF_OPTIONS = { fontExtraProperties: true, isEvalSupported: false } as const;

async function pageItems(page: PDFPageProxy): Promise<Item[]> {
  const content = await page.getTextContent();
  try {
    // Loads the fonts, so their names (and weights) can be read below.
    await page.getOperatorList();
  } catch {
    // Text without font details is still useful.
  }
  const bold = new Map<string, boolean>();
  const isBold = (fontName: string) => {
    if (!bold.has(fontName)) {
      let name = '';
      try {
        const font = page.commonObjs.get(fontName) as { name?: string } | undefined;
        name = font?.name ?? '';
      } catch {
        // Not loaded: weight unknown.
      }
      bold.set(fontName, BOLD.test(name) || BOLD.test(content.styles[fontName]?.fontFamily ?? ''));
    }
    return bold.get(fontName)!;
  };
  const items: Item[] = [];
  for (const it of content.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    const [a, b, c, d, x, y] = it.transform as number[];
    const size = Math.hypot(c!, d!) || Math.hypot(a!, b!) || it.height;
    items.push({ str: it.str, x: x!, right: x! + it.width, y: y!, size, bold: isBold(it.fontName) });
  }
  return items;
}

/** Groups items sharing a baseline into lines, top to bottom, each sorted left to right. */
function group(items: Item[]): Item[][] {
  const sorted = [...items].sort((p, q) => q.y - p.y || p.x - q.x);
  const lines: Array<{ y: number; size: number; items: Item[] }> = [];
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.min(l.size, it.size) * 0.45);
    if (line) line.items.push(it);
    else lines.push({ y: it.y, size: it.size, items: [it] });
  }
  return lines.sort((p, q) => q.y - p.y).map((l) => l.items.sort((p, q) => p.x - q.x));
}

/** The text of a line: small gaps become spaces, wide ones (right-aligned dates) tabs. */
function lineText(items: Item[]): string {
  let out = '';
  let prev: Item | null = null;
  for (const it of items) {
    if (prev) {
      const gap = it.x - prev.right;
      const size = Math.min(prev.size, it.size);
      if (gap > Math.max(size * 2, 18)) out = out.trimEnd() + '\t';
      else if (gap > size * 0.12 && !/\s$/.test(out) && !/^\s/.test(it.str)) out += ' ';
    }
    out += it.str;
    prev = it;
  }
  return out.replace(/[ \u00a0]+/g, ' ').replace(/ ?\t ?/g, '\t').trim();
}

/**
 * The x position of the gap between two columns, or null for a one-column page. A column gap
 * has text on both sides on many lines, almost nothing crossing it, and a right column whose
 * lines start at the same place (unlike dates aligned to the right of a single column).
 */
function findGutter(lines: Item[][], width: number): number | null {
  if (lines.length < 8) return null;
  let best: { score: number; from: number; to: number } | null = null;
  for (let x = width * 0.2; x <= width * 0.8; x += 2) {
    let cross = 0;
    let left = 0;
    let right = 0;
    let both = 0;
    const starts: number[] = [];
    for (const l of lines) {
      let hasL = false;
      let hasR = false;
      let crosses = false;
      for (const it of l) {
        if (it.x < x - 1 && it.right > x + 1) crosses = true;
        else if (it.right <= x + 1) hasL = true;
        else hasR = true;
      }
      if (crosses) cross++;
      else if (hasL && hasR) both++;
      else if (hasL) left++;
      else right++;
      const first = l.find((it) => it.x > x + 1);
      if (!crosses && first) starts.push(Math.round(first.x));
    }
    if (left < 3 || right < 3 || cross > Math.max(2, lines.length * 0.12) || left + right < lines.length * 0.35) continue;
    const counts = new Map<number, number>();
    for (const s of starts) for (const k of [s - 1, s, s + 1]) counts.set(k, (counts.get(k) ?? 0) + 1);
    const aligned = Math.max(...counts.values());
    if (aligned < starts.length * 0.5) continue;
    const score = left + right + both - 3 * cross;
    if (!best || score > best.score) best = { score, from: x, to: x };
    else if (score === best.score && best.to >= x - 2) best.to = x;
  }
  return best ? (best.from + best.to) / 2 : null;
}

function toLines(groups: Item[][], page: number): Line[] {
  if (groups.length === 0) return [];
  const colRight = Math.max(...groups.map((g) => g[g.length - 1]!.right));
  const gaps = groups.slice(1).map((g, i) => groups[i]![0]!.y - g[0]!.y).filter((d) => d > 0);
  const step = gaps.sort((p, q) => p - q)[Math.floor(gaps.length / 2)] ?? 0;
  /** Width of the first word of a line, estimated from its item's average character width. */
  const firstWord = (g: Item[]) => {
    const it = g[0]!;
    const word = it.str.trimStart().split(/\s/)[0] ?? '';
    return (word.length * (it.right - it.x)) / Math.max(1, it.str.length);
  };
  return groups.map((g, i) => {
    const chars = (it: Item) => it.str.replace(/\s/g, '').length;
    const total = g.reduce((n, it) => n + chars(it), 0);
    const boldChars = g.filter((it) => it.bold).reduce((n, it) => n + chars(it), 0);
    const main = g.reduce((p, q) => (chars(q) > chars(p) ? q : p));
    const dy = i ? groups[i - 1]![0]!.y - g[0]!.y : 0;
    const right = g[g.length - 1]!.right;
    const next = groups[i + 1];
    // Wrapped: the next line's first word would not have fitted at the end of this one.
    const full = next ? right + main.size * 0.25 + firstWord(next) > colRight - 0.5 : right >= colRight - main.size * 2.5;
    return {
      text: lineText(g),
      size: Math.round(main.size * 10) / 10,
      bold: total > 0 && boldChars / total >= 0.6,
      x: g[0]!.x,
      right,
      page,
      breakBefore: i > 0 && step > 0 && dy > step * 1.45,
      full,
      heading: false,
      bullet: false,
    };
  });
}

/** Reads the text of a PDF: lines in reading order, and the plain top-to-bottom version. */
export async function extractPdf(doc: PDFDocumentProxy): Promise<Extracted> {
  const raw: string[] = [];
  const lines: Line[] = [];
  const columnPages: number[] = [];
  const pages = Math.min(doc.numPages, MAX_PAGES);
  for (let n = 1; n <= pages; n++) {
    const page = await doc.getPage(n);
    const items = await pageItems(page);
    const all = group(items);
    if (n > 1 && raw.length) raw.push('');
    raw.push(...all.map(lineText));
    const gutter = findGutter(all, page.view[2]! - page.view[0]!);
    let ordered: Line[];
    if (gutter === null) {
      ordered = toLines(all, n);
    } else {
      columnPages.push(n);
      const crosses = (l: Item[]) => l.some((it) => it.x < gutter - 1 && it.right > gutter + 1);
      const firstColumn = all.findIndex((l) => !crosses(l));
      const header = all.slice(0, Math.max(0, firstColumn));
      const body = all.slice(Math.max(0, firstColumn)).flat();
      const left = body.filter((it) => (it.x + it.right) / 2 < gutter);
      const right = body.filter((it) => (it.x + it.right) / 2 >= gutter);
      ordered = [...toLines(header, n), ...toLines(group(left), n), ...toLines(group(right), n)];
      // Each column starts a new block.
      for (const l of ordered) if (l === ordered[header.length] || (right.length && l.x >= gutter && l === ordered.find((o) => o.x >= gutter))) l.breakBefore = true;
    }
    if (lines.length && ordered[0]) ordered[0].breakBefore = !lines[lines.length - 1]!.full;
    lines.push(...ordered);
  }
  return { kind: 'pdf', pages: doc.numPages, raw, lines: lines.filter((l) => l.text), columnPages };
}
