import { defaultDesign, defaultLayout, defaultSettings, emptyCV } from '../../cv/defaults';
import { snapshotOf } from '../../cv/exampleTracking';
import type { CV, Lang } from '../../cv/types';

/** Builds a guide's example CV, tracked as example content like "Try with an example". */
export function makeExample(lang: Lang, content: Partial<CV>): CV {
  const base = emptyCV({ ...defaultSettings(lang), cvLanguageChosen: true });
  const cv: CV = { ...base, layout: defaultLayout(), design: defaultDesign(), ...content };
  return { ...cv, example: snapshotOf(cv) };
}

export const d = (year: string, month = '') => ({ year, month });
