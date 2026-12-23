import type { Locale } from '@/types/schema';

const LOCALE_KEYS = new Set<string>([
  'en', 'ko', 'ja', 'zh-cn', 'zh-tw', 'vi', 'id', 'th', 'es', 'hi', 'ar', 'fr', 'de', 'pt', 'it',
] satisfies Locale[]);

function isLocaleMap(value: object): value is Record<string, unknown> & { en: unknown } {
  return 'en' in value && Object.keys(value).every((key) => LOCALE_KEYS.has(key));
}

/**
 * Prepares catalogue data for a client component: each text keeps only the visitor's language.
 *
 * Props of client components are written into the page's HTML, so passing the raw catalogue ships
 * every translation to everyone. The kept text is stored under `en`, the key `pickText` and
 * `pickList` fall back to, so components read it as before.
 */
export function localizeForClient<T>(data: T, locale: Locale): T {
  if (Array.isArray(data)) return data.map((item) => localizeForClient(item, locale)) as T;
  if (data === null || typeof data !== 'object') return data;
  if (isLocaleMap(data)) return { en: data[locale] ?? data.en } as T;
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, localizeForClient(value, locale)]),
  ) as T;
}
