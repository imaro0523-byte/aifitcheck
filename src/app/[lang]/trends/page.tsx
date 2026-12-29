import { translateUi } from '@/lib/ui-text';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Calendar, Flame } from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { localizeForClient } from '@/lib/localize';
import { TRENDS_CATALOG } from '@/lib/catalog';
import { pickText } from '@/lib/i18n';
import { getTrendsUiCopy } from '@/lib/trends-i18n';
import { TrendsExplorer } from '@/components/trends/TrendsExplorer';
import { TrendBoard } from '@/components/trends/TrendBoard';
import { CompareLinks } from '@/components/CompareLinks';
import { macCopy } from '@/lib/mac-copy';
import { compareCopy } from '@/lib/compare';
import { SocialShareBar } from '@/components/SocialShareBar';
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
  const copy = translateUi(lang, getTrendsUiCopy(lang));
  return buildPageMetadata({
    locale: lang,
    subpath: '/trends/',
    title: [copy.navLabel, compareCopy(lang).daily, compareCopy(lang).weekly, compareCopy(lang).monthly].join(' · '),
    description: `${macCopy(lang).share} · Hugging Face · OpenRouter · ${copy.metaDescription}`,
  });
}

export default async function AiTrendsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = translateUi(lang, getTrendsUiCopy(lang));

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: copy.heroTitle,
    description: copy.metaDescription,
    url: buildCanonicalUrl(`/${lang}/trends/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: TRENDS_CATALOG.playbooks.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: pickText(p.title, lang),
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
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-violet-950 to-blue-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {copy.lastSyncedLabel}: {TRENDS_CATALOG.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.navLabel}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {compareCopy(lang).daily} / {compareCopy(lang).weekly} · {macCopy(lang).share} · {compareCopy(lang).mentions}
          <br />{compareCopy(lang).monthly} · {copy.searchTrendsTitle}
        </p>
      </section>

      <TrendBoard lang={lang} />
      <CompareLinks lang={lang} />
      {/* Interactive Playbooks + Live Trend Pulse */}
      <TrendsExplorer copy={copy} locale={lang} catalog={localizeForClient({...TRENDS_CATALOG, searchTrends:undefined}, lang)} />

      <AdSlot slotId="trends-mid-leaderboard" variant="horizontal" />

      {/* Share Bar */}
      <SocialShareBar
        locale={lang}
        url={buildCanonicalUrl(`/${lang}/trends/`)}
        title={copy.metaTitle}
        hashtags={['VibeCoding', 'AI', 'LocalAI', 'AISpecLab']}
      />

      {/* ROI Calculator Cross-Promo Banner */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.roiBannerTitle}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.roiBannerSubtitle}</p>
        </div>
        <Link
          href={`/${lang}/roi/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.roiBannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <AdSlot slotId="trends-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
