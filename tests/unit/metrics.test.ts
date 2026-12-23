import { describe, expect, it } from 'vitest';
import { contentWidth, fitSize, packLines, splitOversizedWord, textWidth, tidy } from '../../src/pdf/metrics';

describe('PDF text measuring', () => {
  it('measures with real font widths', () => {
    expect(textWidth('0000', 10)).toBeCloseTo(24, 0);
    expect(textWidth('W', 10, 'bold')).toBeGreaterThan(textWidth('i', 10, 'bold'));
  });

  it('collapses runs of spaces without touching case', () => {
    expect(tidy('  Led   the  iOS team ')).toBe('Led the iOS team');
  });

  it('packs items into lines that fit, never splitting an item', () => {
    const items = ['TypeScript', 'Go', 'PostgreSQL', 'Kubernetes', 'System design', 'Observability'];
    const lines = packLines(items, ' · ', 150, 10);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' · ')).toBe(items.join(' · '));
    for (const l of lines) expect(textWidth(l, 10)).toBeLessThanOrEqual(150);
  });

  it('shrinks a single item that is too wide, down to a minimum', () => {
    const url = 'github.com/' + 'a'.repeat(120);
    expect(fitSize('short', contentWidth('A4'), 9.5)).toBe(9.5);
    expect(fitSize(url, contentWidth('A4'), 9.5)).toBeLessThan(9.5);
    expect(fitSize('x'.repeat(2000), contentWidth('A4'), 9.5)).toBe(6.5);
  });

  it('only splits words wider than a line, without hyphens', () => {
    expect(splitOversizedWord('pluridisciplinaire', contentWidth('A4'))).toBeNull();
    const parts = splitOversizedWord('Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(3), contentWidth('A4'));
    expect(parts).not.toBeNull();
    expect(parts!.every((p) => p.hyphen === null)).toBe(true);
    expect(parts!.map((p) => p.string).join('')).toBe('Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(3));
  });
});
