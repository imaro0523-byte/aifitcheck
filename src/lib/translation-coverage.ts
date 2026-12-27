import type { Locale } from '@/types/schema';

/**
 * Page families whose body text is still mostly English in a locale (measured on the built pages, 2026-12-26).
 * Search engines are pointed to the English page for these, so they are not offered as translations.
 * Remove a family from a locale once its texts are translated.
 */
const UNTRANSLATED_FAMILIES = ['news', 'rankings', 'roi', 'trends', 'model', 'guides', 'cloud-ai'];

const UNTRANSLATED: Partial<Record<Locale, readonly string[]>> = {
  'zh-cn': [...UNTRANSLATED_FAMILIES, 'device'],
  'zh-tw': [...UNTRANSLATED_FAMILIES, 'device'],
  id: [...UNTRANSLATED_FAMILIES, 'device'],
  vi: UNTRANSLATED_FAMILIES,
  th: UNTRANSLATED_FAMILIES,
  hi: UNTRANSLATED_FAMILIES,
  ar: UNTRANSLATED_FAMILIES,
  fr: UNTRANSLATED_FAMILIES,
  de: UNTRANSLATED_FAMILIES,
  pt: UNTRANSLATED_FAMILIES,
  it: UNTRANSLATED_FAMILIES,
};

/** `subpath` has no locale prefix, e.g. `/model/gemma-4-12b/`. */
export function isTranslated(locale: Locale, subpath: string): boolean {
  const family = subpath.split('/').filter(Boolean)[0] ?? '';
  return !UNTRANSLATED[locale]?.includes(family);
}
