import { Font } from '@react-pdf/renderer';
import type { FontId } from '../cv/types';
import type { FontFiles } from './fontFiles';
import { contentWidth, splitOversizedWord } from './metrics';

/** IBM Plex Sans covers every Latin letter; other fonts fall back to it for anything they lack. */
export const PDF_FONT = 'CVSans';

const family = (id: FontId) => (id === 'plex-sans' ? PDF_FONT : `CV-${id}`);

/**
 * The font names for a CV font, in fallback order: the font itself, its Latin Extended file,
 * then IBM Plex Sans. The PDF engine picks, letter by letter, the first one that has the glyph.
 */
export function fontStack(id: FontId): string[] {
  return id === 'plex-sans' ? [PDF_FONT] : [family(id), `${family(id)}-ext`, PDF_FONT];
}

let registered = false;

/** Registers the embedded fonts. Files are only downloaded when a CV uses them. */
export function registerFonts(files: Record<FontId, FontFiles>): void {
  if (registered) return;
  registered = true;
  for (const [id, f] of Object.entries(files) as Array<[FontId, FontFiles]>) {
    Font.register({
      family: family(id),
      fonts: [
        { src: f.regular, fontWeight: 400 },
        { src: f.bold, fontWeight: 700 },
      ],
    });
    if (f.ext) {
      Font.register({
        family: `${family(id)}-ext`,
        fonts: [
          { src: f.ext.regular, fontWeight: 400 },
          { src: f.ext.bold, fontWeight: 700 },
        ],
      });
    }
  }
  // Never hyphenate: parsers would read "manage-ment" as two words. Only words wider than a
  // whole line are split, at URL punctuation where possible, and without a hyphen.
  const narrowest = Math.min(contentWidth('A4', 72), contentWidth('LETTER', 72));
  Font.registerHyphenationCallback((word) => splitOversizedWord(word, narrowest) ?? [word]);
}
