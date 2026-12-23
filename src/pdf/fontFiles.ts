// The CV fonts, self-hosted. Each font has a Latin file (French accents included) and a
// Latin Extended file used only for rarer letters. All are under the SIL Open Font License.
import type { FontId } from '../cv/types';
import plexRegular from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Regular.woff?url';
import plexBold from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Bold.woff?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import interExt400 from '@fontsource/inter/files/inter-latin-ext-400-normal.woff?url';
import interExt700 from '@fontsource/inter/files/inter-latin-ext-700-normal.woff?url';
import sourceSans3400 from '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff?url';
import sourceSans3700 from '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff?url';
import sourceSans3Ext400 from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-400-normal.woff?url';
import sourceSans3Ext700 from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-700-normal.woff?url';
import lato400 from '@fontsource/lato/files/lato-latin-400-normal.woff?url';
import lato700 from '@fontsource/lato/files/lato-latin-700-normal.woff?url';
import latoExt400 from '@fontsource/lato/files/lato-latin-ext-400-normal.woff?url';
import latoExt700 from '@fontsource/lato/files/lato-latin-ext-700-normal.woff?url';
import openSans400 from '@fontsource/open-sans/files/open-sans-latin-400-normal.woff?url';
import openSans700 from '@fontsource/open-sans/files/open-sans-latin-700-normal.woff?url';
import openSansExt400 from '@fontsource/open-sans/files/open-sans-latin-ext-400-normal.woff?url';
import openSansExt700 from '@fontsource/open-sans/files/open-sans-latin-ext-700-normal.woff?url';
import merriweather400 from '@fontsource/merriweather/files/merriweather-latin-400-normal.woff?url';
import merriweather700 from '@fontsource/merriweather/files/merriweather-latin-700-normal.woff?url';
import merriweatherExt400 from '@fontsource/merriweather/files/merriweather-latin-ext-400-normal.woff?url';
import merriweatherExt700 from '@fontsource/merriweather/files/merriweather-latin-ext-700-normal.woff?url';
import sourceSerif4400 from '@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff?url';
import sourceSerif4700 from '@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff?url';
import sourceSerif4Ext400 from '@fontsource/source-serif-4/files/source-serif-4-latin-ext-400-normal.woff?url';
import sourceSerif4Ext700 from '@fontsource/source-serif-4/files/source-serif-4-latin-ext-700-normal.woff?url';
import lora400 from '@fontsource/lora/files/lora-latin-400-normal.woff?url';
import lora700 from '@fontsource/lora/files/lora-latin-700-normal.woff?url';
import loraExt400 from '@fontsource/lora/files/lora-latin-ext-400-normal.woff?url';
import loraExt700 from '@fontsource/lora/files/lora-latin-ext-700-normal.woff?url';

export interface FontFiles {
  regular: string;
  bold: string;
  /** Rarer letters; absent for IBM Plex Sans, whose files cover everything. */
  ext?: { regular: string; bold: string };
}

export const FONT_FILES: Record<FontId, FontFiles> = {
  'plex-sans': { regular: plexRegular, bold: plexBold },
  inter: { regular: inter400, bold: inter700, ext: { regular: interExt400, bold: interExt700 } },
  'source-sans': { regular: sourceSans3400, bold: sourceSans3700, ext: { regular: sourceSans3Ext400, bold: sourceSans3Ext700 } },
  lato: { regular: lato400, bold: lato700, ext: { regular: latoExt400, bold: latoExt700 } },
  'open-sans': { regular: openSans400, bold: openSans700, ext: { regular: openSansExt400, bold: openSansExt700 } },
  merriweather: { regular: merriweather400, bold: merriweather700, ext: { regular: merriweatherExt400, bold: merriweatherExt700 } },
  'source-serif': { regular: sourceSerif4400, bold: sourceSerif4700, ext: { regular: sourceSerif4Ext400, bold: sourceSerif4Ext700 } },
  lora: { regular: lora400, bold: lora700, ext: { regular: loraExt400, bold: loraExt700 } },
};
