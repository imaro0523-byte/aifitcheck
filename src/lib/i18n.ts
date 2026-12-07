import type { Dictionary, Locale } from '@/types/schema';
import enDict from '@/i18n/en.json';
import koDict from '@/i18n/ko.json';
import jaDict from '@/i18n/ja.json';
import esDict from '@/i18n/es.json';

// Strict compile-time verification: every locale JSON MUST satisfy Dictionary completely.
const DICTIONARIES: Record<Locale, Dictionary> = {
  en: enDict satisfies Dictionary,
  ko: koDict satisfies Dictionary,
  ja: jaDict satisfies Dictionary,
  es: esDict satisfies Dictionary,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}
