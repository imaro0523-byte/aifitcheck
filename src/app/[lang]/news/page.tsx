import { translateUi } from '@/lib/ui-text';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Calendar, Newspaper } from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { localizeForClient } from '@/lib/localize';
import { DAILY_NEWS, NEWS_ISSUES } from '@/lib/catalog';
import { pickText } from '@/lib/i18n';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { NewsExplorer } from '@/components/news/NewsExplorer';
import { AdSlot } from '@/components/AdSlot';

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
  const copy = translateUi(lang, getNewsUiCopy(lang));
  return buildPageMetadata({
    locale: lang,
    subpath: '/news/',
    title: copy.metaTitle,
    description: copy.metaDescription,
  });
}

export default async function NewsArchivePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = translateUi(lang, getNewsUiCopy(lang));

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: copy.heroTitle,
    description: copy.metaDescription,
    url: buildCanonicalUrl(`/${lang}/news/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: NEWS_ISSUES.map((issue, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: pickText(issue.title, lang),
        url: buildCanonicalUrl(`/${lang}/news/${issue.slug}/`),
      })),
    },
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />

      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {copy.lastSyncedLabel}: {DAILY_NEWS.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
      </section>

      <NewsExplorer copy={copy} locale={lang} issues={localizeForClient(NEWS_ISSUES, lang)} />

      <AdSlot slotId="news-archive-leaderboard" variant="horizontal" />

      {/* Editorial Transparency Note */}
      <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
        {copy.editorialNote}
      </p>

      {/* Scanner CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.scannerBannerTitle}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.scannerBannerSubtitle}</p>
        </div>
        <Link
          href={`/${lang}/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.scannerBannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <AdSlot slotId="news-archive-bottom" variant="rectangle" />
    </div>
  );
}
