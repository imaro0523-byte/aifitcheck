import type { Metadata } from 'next';
import type { Locale } from '@/types/schema';
import { isTranslated } from '@/lib/translation-coverage';

export const SITE_NAME = 'AISpecLab';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com'
).replace(/\/+$/, '');

export const REPORT_ISSUE_BASE_URL =
  process.env.NEXT_PUBLIC_REPORT_URL ||
  'https://github.com/imaro0523-byte/aifitcheck/issues/new';

/** Search engine ownership verification tokens (public HTML meta tags; overridable via env vars) */
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
  '6vvctd2R4wSI-Vex2siKyhMSxjqmc5KvoAWsmYXgWMU';

/** Legacy .pages.dev Google verification token kept so existing Search Console property stays verified */
export const GOOGLE_SITE_VERIFICATION_LEGACY =
  '33ES4J1NQdbwNlOFD8UXbknjpDF-GZE4oOKyWvUQqO8';

export const NAVER_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION ||
  '83d9974ee3cbe3645226307759ed64f1e59de867';

/** Legacy .pages.dev Naver verification token kept so existing Search Advisor property stays verified */
export const NAVER_SITE_VERIFICATION_LEGACY =
  '5b752f291b88df0c761e2540569afb70f370b210';

/** Bing Webmaster Tools verification (also indexes global Yahoo! Search) */
export const BING_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ||
  '654C6F8AFAAF34773EF10CBAD983EB40';

/** Google AdSense Publisher ID, e.g., "ca-pub-1234567890123456" */
export const ADSENSE_CLIENT_ID =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-7166458544493779';

/** Namespace for anonymous zero-quota static visitor counter */
export const VISITOR_COUNTER_NAMESPACE =
  process.env.NEXT_PUBLIC_COUNTER_NAMESPACE || 'aifitcheck-pages-live';

export const SUPPORTED_LOCALES: readonly Locale[] = [
  'en',
  'ko',
  'ja',
  'zh-cn',
  'zh-tw',
  'vi',
  'id',
  'th',
  'es',
  'hi',
  'ar',
  'fr',
  'de',
  'pt',
  'it',
] as const;

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_META: Record<
  Locale,
  {
    label: string;
    nativeLabel: string;
    htmlLang: string;
    ogLocale: string;
    dir: 'ltr' | 'rtl';
    regionHint: string;
  }
> = {
  en: { label: 'English', nativeLabel: 'English', htmlLang: 'en', ogLocale: 'en_US', dir: 'ltr', regionHint: 'Global / SG / PH' },
  ko: { label: 'Korean', nativeLabel: '한국어', htmlLang: 'ko', ogLocale: 'ko_KR', dir: 'ltr', regionHint: 'KR' },
  ja: { label: 'Japanese', nativeLabel: '日本語', htmlLang: 'ja', ogLocale: 'ja_JP', dir: 'ltr', regionHint: 'JP' },
  'zh-cn': { label: 'Simplified Chinese', nativeLabel: '简体中文', htmlLang: 'zh-CN', ogLocale: 'zh_CN', dir: 'ltr', regionHint: 'CN / SG' },
  'zh-tw': { label: 'Traditional Chinese', nativeLabel: '繁體中文', htmlLang: 'zh-TW', ogLocale: 'zh_TW', dir: 'ltr', regionHint: 'TW / HK' },
  vi: { label: 'Vietnamese', nativeLabel: 'Tiếng Việt', htmlLang: 'vi', ogLocale: 'vi_VN', dir: 'ltr', regionHint: 'VN' },
  id: { label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', htmlLang: 'id', ogLocale: 'id_ID', dir: 'ltr', regionHint: 'ID / MY' },
  th: { label: 'Thai', nativeLabel: 'ภาษาไทย', htmlLang: 'th', ogLocale: 'th_TH', dir: 'ltr', regionHint: 'TH' },
  es: { label: 'Spanish', nativeLabel: 'Español', htmlLang: 'es', ogLocale: 'es_ES', dir: 'ltr', regionHint: 'ES / LATAM' },
  hi: { label: 'Hindi', nativeLabel: 'हिन्दी', htmlLang: 'hi', ogLocale: 'hi_IN', dir: 'ltr', regionHint: 'IN' },
  ar: { label: 'Arabic', nativeLabel: 'العربية', htmlLang: 'ar', ogLocale: 'ar_SA', dir: 'rtl', regionHint: 'MENA' },
  fr: { label: 'French', nativeLabel: 'Français', htmlLang: 'fr', ogLocale: 'fr_FR', dir: 'ltr', regionHint: 'FR' },
  de: { label: 'German', nativeLabel: 'Deutsch', htmlLang: 'de', ogLocale: 'de_DE', dir: 'ltr', regionHint: 'DACH' },
  pt: { label: 'Portuguese', nativeLabel: 'Português', htmlLang: 'pt', ogLocale: 'pt_BR', dir: 'ltr', regionHint: 'BR / PT' },
  it: { label: 'Italian', nativeLabel: 'Italiano', htmlLang: 'it', ogLocale: 'it_IT', dir: 'ltr', regionHint: 'IT' },
};

export function isValidLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

const LOCALE_PATH_REGEX = new RegExp(
  `^\\/(${SUPPORTED_LOCALES.join('|')})(\\/|$)`
);

export function stripLocalePrefix(pathname: string): string {
  return pathname.replace(LOCALE_PATH_REGEX, '/');
}

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export function buildLocaleAlternates(subpath: string): Record<string, string> {
  const normalized = subpath.startsWith('/') ? subpath : `/${subpath}`;
  const withTrailing = normalized.endsWith('/') ? normalized : `${normalized}/`;
  const map: Record<string, string> = {};
  for (const loc of SUPPORTED_LOCALES) {
    if (!isTranslated(loc, withTrailing)) continue;
    map[LOCALE_META[loc].htmlLang] = buildCanonicalUrl(`/${loc}${withTrailing}`);
  }
  map['x-default'] = buildCanonicalUrl(`/en${withTrailing}`);
  return map;
}

export interface PageMetadataOptions {
  locale: Locale;
  subpath: string;
  title: string;
  description: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
}

/**
 * Builds complete SEO metadata (canonical, 15-locale hreflang, page-specific OpenGraph & Twitter cards)
 * while preventing redundant "AISpecLab ... | AISpecLab" double-brand titles.
 */
export function buildPageMetadata({
  locale,
  subpath,
  title,
  description,
  type = 'website',
  publishedTime,
  modifiedTime,
}: PageMetadataOptions): Metadata {
  const normalized = subpath.startsWith('/') ? subpath : `/${subpath}`;
  const withTrailing = normalized.endsWith('/') ? normalized : `${normalized}/`;
  const canonicalLocale = isTranslated(locale, withTrailing) ? locale : 'en';
  const canonicalUrl = buildCanonicalUrl(`/${canonicalLocale}${withTrailing}`);
  const ogImageUrl = locale === 'ko' ? '/og-image-ko.png' : '/og-image.png';
  const hasBrand = title.toLowerCase().includes(SITE_NAME.toLowerCase());
  const fullSocialTitle = hasBrand ? title : `${title} | ${SITE_NAME}`;

  return {
    title: hasBrand ? { absolute: title } : title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLocaleAlternates(withTrailing),
    },
    openGraph: {
      title: fullSocialTitle,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      locale: LOCALE_META[locale].ogLocale,
      type,
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
      ...(type === 'article' && modifiedTime ? { modifiedTime } : {}),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: fullSocialTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullSocialTitle,
      description,
      images: [ogImageUrl],
    },
  };
}
