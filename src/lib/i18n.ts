import type {
  Dictionary,
  Locale,
  LocalizedString,
  LocalizedStringArray,
} from '@/types/schema';
import enDict from '@/i18n/en.json';
import koDict from '@/i18n/ko.json';
import jaDict from '@/i18n/ja.json';
import esDict from '@/i18n/es.json';
import hiDict from '@/i18n/hi.json';
import arDict from '@/i18n/ar.json';
import frDict from '@/i18n/fr.json';
import deDict from '@/i18n/de.json';
import ptDict from '@/i18n/pt.json';
import itDict from '@/i18n/it.json';

// Strict compile-time verification: every locale JSON MUST satisfy Dictionary completely.
const DICTIONARIES: Record<Locale, Dictionary> = {
  en: enDict satisfies Dictionary,
  ko: koDict satisfies Dictionary,
  ja: jaDict satisfies Dictionary,
  es: esDict satisfies Dictionary,
  hi: hiDict satisfies Dictionary,
  ar: arDict satisfies Dictionary,
  fr: frDict satisfies Dictionary,
  de: deDict satisfies Dictionary,
  pt: ptDict satisfies Dictionary,
  it: itDict satisfies Dictionary,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}

export function pickText(map: LocalizedString, locale: Locale): string {
  return map[locale] ?? map.en;
}

export function pickList(map: LocalizedStringArray, locale: Locale): string[] {
  return map[locale] ?? map.en;
}
