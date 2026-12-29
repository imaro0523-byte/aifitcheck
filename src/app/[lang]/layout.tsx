import { translateUi } from '@/lib/ui-text';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  buildCanonicalUrl,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary } from '@/lib/i18n';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { getRoiUiCopy } from '@/lib/roi-data';
import { getTrendsUiCopy } from '@/lib/trends-i18n';
import { Header } from '@/components/Header';
import { compareCopy } from '@/lib/compare';
import { Footer } from '@/components/Footer';
import { LanguageBanner } from '@/components/LanguageBanner';
import { LocaleHtmlLang } from '@/components/LocaleHtmlLang';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};

  const dict = getDictionary(lang);
  const alternatesLanguages: Record<string, string> = {};
  for (const loc of SUPPORTED_LOCALES) {
    alternatesLanguages[LOCALE_META[loc].htmlLang] = buildCanonicalUrl(`/${loc}/`);
  }

  const ogImageUrl = lang === 'ko' ? '/og-image-ko.png' : '/og-image.png';
  const rssFile =
    lang === 'ko' ||
    lang === 'ja' ||
    lang === 'es' ||
    lang === 'zh-cn' ||
    lang === 'zh-tw' ||
    lang === 'vi' ||
    lang === 'id' ||
    lang === 'th'
      ? `/rss-${lang}.xml`
      : '/rss-en.xml';

  return {
    title: {
      default: dict.meta.siteTitle,
      template: `%s | ${SITE_NAME}`,
    },
    description: dict.meta.siteDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/`),
      languages: {
        ...alternatesLanguages,
        'x-default': buildCanonicalUrl('/en/'),
      },
      types: {
        'application/rss+xml': buildCanonicalUrl(rssFile),
      },
    },
    openGraph: {
      title: dict.meta.siteTitle,
      description: dict.meta.siteDescription,
      locale: LOCALE_META[lang].ogLocale,
      siteName: SITE_NAME,
      type: 'website',
      url: buildCanonicalUrl(`/${lang}/`),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: dict.meta.siteTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.meta.siteTitle,
      description: dict.meta.siteDescription,
      images: [ogImageUrl],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const dict = getDictionary(lang);
  const rankingsNavLabel = translateUi(lang, getRankingsUiCopy(lang)).navLabel;
  const roiNavLabel = translateUi(lang, getRoiUiCopy(lang)).navLabel;
  const trendsNavLabel = translateUi(lang, getTrendsUiCopy(lang)).navLabel;
  const newsNavLabel = translateUi(lang, getNewsUiCopy(lang)).navLabel;
  const dir = LOCALE_META[lang].dir;

  const siteGraphJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        alternateName: 'AI Spec Lab',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/icon.svg`,
        sameAs: ['https://github.com/imaro0523-byte/aifitcheck'],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: 'AI Spec Lab',
        url: buildCanonicalUrl(`/${lang}/`),
        inLanguage: LOCALE_META[lang].htmlLang,
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col" data-locale={lang} dir={dir}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteGraphJsonLd) }}
      />
      <LocaleHtmlLang locale={lang} />
      <LanguageBanner currentLocale={lang} />
      <Header
        locale={lang}
        labels={{
          compare: compareCopy(lang).title,
          home: dict.nav.home,
          rankings: rankingsNavLabel,
          roi: roiNavLabel,
          trends: trendsNavLabel,
          news: newsNavLabel,
          cloudAi: dict.nav.cloudAi,
          guides: dict.nav.guides,
          about: dict.nav.about,
          privacy: dict.nav.privacy,
          darkMode: dict.nav.darkMode,
          lightMode: dict.nav.lightMode,
          openMenu: dict.nav.openMenu,
          closeMenu: dict.nav.closeMenu,
        }}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-8">
        {children}
      </main>
      <Footer
        locale={lang}
        labels={{
          tagline: dict.footer.tagline,
          privacyNote: dict.footer.privacyNote,
          productTitle: dict.footer.productTitle,
          trustTitle: dict.footer.trustTitle,
          languagesTitle: dict.footer.languagesTitle,
          copyright: dict.footer.copyright,
          home: dict.nav.home,
          rankings: rankingsNavLabel,
          roi: roiNavLabel,
          trends: trendsNavLabel,
          news: newsNavLabel,
          cloudAi: dict.nav.cloudAi,
          guides: dict.nav.guides,
          about: dict.nav.about,
          privacy: dict.nav.privacy,
          disclaimer: dict.nav.disclaimer,
          contact: dict.nav.contact,
        }}
      />
    </div>
  );
}
