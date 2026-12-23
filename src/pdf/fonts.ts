import { Font } from '@react-pdf/renderer';
import { PDF_FONT } from './CvDocument';

export interface FontSources {
  regular: string;
  italic: string;
  semibold: string;
  bold: string;
}

let registered = false;

/** Registers the embedded CV font. IBM Plex Sans covers French accents and ligatures such as œ. */
export function registerFonts(src: FontSources): void {
  if (registered) return;
  registered = true;
  Font.register({
    family: PDF_FONT,
    fonts: [
      { src: src.regular, fontWeight: 400 },
      { src: src.italic, fontWeight: 400, fontStyle: 'italic' },
      { src: src.semibold, fontWeight: 600 },
      { src: src.bold, fontWeight: 700 },
    ],
  });
  // Never split words with hyphens: parsers would read "manage-ment" as two words.
  Font.registerHyphenationCallback((word) => [word]);
}
