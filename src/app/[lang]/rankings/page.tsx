import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, RefreshCw, Trophy } from 'lucide-react';
import {
  buildCanonicalUrl,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { RANKINGS } from '@/lib/catalog';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { RankingsExplorer } from '@/components/rankings/RankingsExplorer';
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
  const copy = getRankingsUiCopy(lang);
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/rankings/`),
    },
  };
}

export default async function RankingsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = getRankingsUiCopy(lang);

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: copy.heroTitle,
    description: copy.metaDescription,
    url: buildCanonicalUrl(`/${lang}/rankings/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    itemListElement: RANKINGS.entries
      .filter((e) => e.rank === 1)
      .map((entry, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: `${entry.name} (${entry.track.toUpperCase()} · ${entry.category})`,
        url: entry.officialUrl,
      })),
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />

      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-emerald-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {copy.lastSyncedLabel}: {RANKINGS.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
        <p className="mt-3 inline-block rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-100">
          {copy.scopeNote}
        </p>
      </section>

      {/* Interactive Local vs Cloud Rankings Explorer */}
      <RankingsExplorer locale={lang} catalog={RANKINGS} />

      <AdSlot slotId="rankings-mid-leaderboard" variant="horizontal" />

      {/* Share Bar */}
      <SocialShareBar
        locale={lang}
        url={buildCanonicalUrl(`/${lang}/rankings/`)}
        title={copy.metaTitle}
        hashtags={['AI', 'LocalAI', 'LLM', 'AISpecLab']}
      />

      {/* Hardware Scanner CTA */}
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

      <AdSlot slotId="rankings-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
