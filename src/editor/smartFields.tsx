import { useCallback, useContext } from 'react';
import { searchLanguages } from '../cv/languageNames';
import { browsePlaces, preloadPlaces, searchPlaces } from '../cv/places';
import { useI18n } from '../i18n';
import { Combobox } from './Combobox';
import { CvLangContext } from './cvLang';

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  name?: string;
  placeholder?: string;
  className?: string;
  optional?: boolean;
}

/** A city, region or country, with suggestions in the CV language. */
export function PlaceField({ withCountry, ...props }: FieldProps & { withCountry: boolean }) {
  const { t } = useI18n();
  const lang = useContext(CvLangContext) ?? 'en';
  const search = useCallback((q: string) => searchPlaces(q, { lang, withCountry }), [lang, withCountry]);
  const browse = useCallback(() => browsePlaces({ lang, withCountry }), [lang, withCountry]);
  return <Combobox {...props} search={search} browse={browse} prepare={() => void preloadPlaces()} credit={t.landing.geonames} />;
}

/** A language name, searchable in French and English and written in the CV language. */
export function LanguageNameField(props: FieldProps) {
  const lang = useContext(CvLangContext) ?? 'en';
  const search = useCallback((q: string) => searchLanguages(q, lang), [lang]);
  const browse = useCallback(() => searchLanguages('', lang), [lang]);
  return <Combobox {...props} search={search} browse={browse} />;
}
