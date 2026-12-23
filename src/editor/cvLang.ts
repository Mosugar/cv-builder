import { createContext } from 'react';
import type { FontId, Lang } from '../cv/types';

/**
 * The language of the CV being edited. Content fields carry it as their `lang`, so the
 * browser checks spelling in the CV's language rather than the interface language.
 */
export const CvLangContext = createContext<Lang | undefined>(undefined);

/** The CV font, so content fields can say when the PDF cannot draw some of their characters. */
export const CvFontContext = createContext<FontId | undefined>(undefined);
