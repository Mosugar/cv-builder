import type { FontId, Paper } from '../cv/types';
import { WIDTHS } from './metrics-data';

const FALLBACK = 640;

/** Width of a string in points, measured with the embedded font's real advance widths. */
export function textWidth(text: string, size: number, weight: 'regular' | 'bold' = 'regular', font: FontId = 'plex-sans'): number {
  const table = WIDTHS[font][weight];
  let units = 0;
  for (const ch of text) units += table[ch] ?? FALLBACK;
  return (units * size) / 1000;
}

export const PAGE_MARGIN_X = 48;
const PAGE_WIDTH: Record<Paper, number> = { A4: 595.28, LETTER: 612 };

export function contentWidth(paper: Paper, margin = PAGE_MARGIN_X): number {
  return PAGE_WIDTH[paper] - margin * 2;
}

/** Collapses runs of spaces and tabs. Double spaces make the PDF engine break lines with a hyphen. */
export function tidy(text: string): string {
  return text.replace(/[ \t\u00a0]+/g, ' ').trim();
}

/**
 * Packs items into lines joined by a separator, so that a line never wraps in the middle of
 * the list: no separator is ever left alone at the start or end of a line.
 */
export function packLines(items: string[], separator: string, maxWidth: number, size: number, font: FontId = 'plex-sans'): string[] {
  return packItems(items.map((text) => ({ text })), separator, maxWidth, size, font).map((line) =>
    line.map((item) => item.text).join(separator),
  );
}

/** The same packing for items that carry more than text, such as a link target. */
export function packItems<T extends { text: string }>(items: T[], separator: string, maxWidth: number, size: number, font: FontId = 'plex-sans'): T[][] {
  const lines: T[][] = [];
  let current: T[] = [];
  // Keep a small margin for rounding and kerning.
  const limit = maxWidth * 0.97;
  const width = (line: T[]) => textWidth(line.map((i) => i.text).join(separator), size, 'regular', font);
  for (const item of items) {
    if (current.length === 0 || width([...current, item]) <= limit) {
      current.push(item);
    } else {
      lines.push(current);
      current = [item];
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

/** Font size that lets a single unbreakable item (such as a long URL) fit on one line. */
export function fitSize(text: string, maxWidth: number, size: number, min = 6.5, font: FontId = 'plex-sans'): number {
  const width = textWidth(text, size, 'regular', font);
  if (width <= maxWidth * 0.97) return size;
  return Math.max(min, Math.floor(((size * maxWidth * 0.97) / width) * 10) / 10);
}

const BREAK_AFTER = /[/._\-?&=@#]/;
const CHUNK = 18;

/**
 * Splits only words that are wider than any line could hold, preferring URL punctuation, and
 * never adds a hyphen. Shorter words are kept whole.
 */
export function splitOversizedWord(word: string, maxWidth: number): Array<{ string: string; hyphen: null }> | null {
  // One rule for every font and size: measured with the widest font at the largest text size.
  if (textWidth(word, 12, 'bold', 'merriweather') <= maxWidth * 0.95) return null;
  const parts: string[] = [];
  let current = '';
  for (const ch of word) {
    current += ch;
    if ((BREAK_AFTER.test(ch) && current.length >= 4) || current.length >= CHUNK) {
      parts.push(current);
      current = '';
    }
  }
  if (current) parts.push(current);
  return parts.map((string) => ({ string, hyphen: null }));
}
