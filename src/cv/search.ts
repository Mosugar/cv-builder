/** Lower case, without accents or ligatures, so "Fes", "fès" and "FÈS" all match. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[’`´]/g, "'")
    .toLowerCase()
    .trim();
}

/**
 * 0 for an exact match, 1 when the text starts with the query, 2 when a word starts with it,
 * 3 when it appears anywhere, and -1 when it does not match. Lower is better.
 */
export function matchRank(text: string, query: string): number {
  const t = fold(text);
  const q = fold(query);
  if (!q || t === q) return 0;
  if (t.startsWith(q)) return 1;
  if (t.split(/[\s,'()\-/]+/).some((word) => word.startsWith(q))) return 2;
  return t.includes(q) ? 3 : -1;
}

export interface Suggestion {
  /** What goes into the field when chosen. */
  value: string;
  /** Extra context shown next to it, such as a region or the name in another language. */
  detail?: string;
}

/** Best matches first; ties keep their original order (largest city, most common language). */
export function rankSuggestions<T>(items: T[], query: string, texts: (item: T) => string[], limit = 50): T[] {
  const ranked: Array<{ item: T; rank: number; index: number }> = [];
  items.forEach((item, index) => {
    let best = -1;
    for (const text of texts(item)) {
      const r = matchRank(text, query);
      if (r >= 0 && (best < 0 || r < best)) best = r;
    }
    if (best >= 0) ranked.push({ item, rank: best, index });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return ranked.slice(0, limit).map((r) => r.item);
}
