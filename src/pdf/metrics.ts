import type { Paper } from '../cv/types';
import { WIDTHS } from './metrics-data';

const FALLBACK = 640;

/** Width of a string in points, measured with the embedded font's real advance widths. */
export function textWidth(text: string, size: number, weight: 'regular' | 'bold' = 'regular'): number {
  const table = WIDTHS[weight];
  let units = 0;
  for (const ch of text) units += table[ch] ?? FALLBACK;
  return (units * size) / 1000;
}

export const PAGE_MARGIN_X = 48;
const PAGE_WIDTH: Record<Paper, number> = { A4: 595.28, LETTER: 612 };

export function contentWidth(paper: Paper): number {
  return PAGE_WIDTH[paper] - PAGE_MARGIN_X * 2;
}

/** Collapses runs of spaces and tabs. Double spaces make the PDF engine break lines with a hyphen. */
export function tidy(text: string): string {
  return text.replace(/[ \t\u00a0]+/g, ' ').trim();
}

/**
 * Packs items into lines joined by a separator, so that a line never wraps in the middle of
 * the list: no separator is ever left alone at the start or end of a line.
 */
export function packLines(items: string[], separator: string, maxWidth: number, size: number): string[] {
  const lines: string[] = [];
  let current = '';
  // Keep a small margin for rounding and kerning.
  const limit = maxWidth * 0.97;
  for (const item of items) {
    const candidate = current ? current + separator + item : item;
    if (!current || textWidth(candidate, size) <= limit) {
      current = candidate;
    } else {
      lines.push(current);
      current = item;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Font size that lets a single unbreakable item (such as a long URL) fit on one line. */
export function fitSize(text: string, maxWidth: number, size: number, min = 6.5): number {
  const width = textWidth(text, size);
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
  if (textWidth(word, 10.5, 'bold') <= maxWidth * 0.95) return null;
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
