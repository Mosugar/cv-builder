import { createContext, useContext } from 'react';
import type { Lang } from '../cv/types';
import { en, type Messages } from './en';
import { fr } from './fr';

export const MESSAGES: Record<Lang, Messages> = { en, fr };

export interface I18nValue {
  lang: Lang;
  t: Messages;
  setLang: (lang: Lang) => void;
}

export const I18nContext = createContext<I18nValue>({ lang: 'en', t: en, setLang: () => {} });

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}

export function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'en';
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
