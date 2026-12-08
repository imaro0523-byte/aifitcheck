import type { Locale } from '@/types/schema';

export const SITE_NAME = 'AIFitCheck';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aifitcheck.pages.dev'
).replace(/\/+$/, '');

export const REPORT_ISSUE_BASE_URL =
  process.env.NEXT_PUBLIC_REPORT_URL ||
  'https://github.com/imaro0523-byte/aifitcheck/issues/new';

/** Search engine ownership verification tokens (public HTML meta tags; overridable via env vars) */
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
  '33ES4J1NQdbwNlOFD8UXbknjpDF-GZE4oOKyWvUQqO8';

export const NAVER_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION ||
  '5b752f291b88df0c761e2540569afb70f370b210';

/** Bing Webmaster Tools verification (also indexes global Yahoo! Search) */
export const BING_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || '';

/** Google AdSense Publisher ID, e.g., "ca-pub-1234567890123456" */
export const ADSENSE_CLIENT_ID =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || '';

/** Namespace for anonymous zero-quota static visitor counter */
export const VISITOR_COUNTER_NAMESPACE =
  process.env.NEXT_PUBLIC_COUNTER_NAMESPACE || 'aifitcheck-pages-live';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'ko', 'ja', 'es'] as const;

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_META: Record<
  Locale,
  { label: string; nativeLabel: string; htmlLang: string; ogLocale: string }
> = {
  en: { label: 'English', nativeLabel: 'English', htmlLang: 'en', ogLocale: 'en_US' },
  ko: { label: 'Korean', nativeLabel: '한국어', htmlLang: 'ko', ogLocale: 'ko_KR' },
  ja: { label: 'Japanese', nativeLabel: '日本語', htmlLang: 'ja', ogLocale: 'ja_JP' },
  es: { label: 'Spanish', nativeLabel: 'Español', htmlLang: 'es', ogLocale: 'es_ES' },
};

export function isValidLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}
