import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookOpen, Clock, ShieldCheck } from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickList, pickText } from '@/lib/i18n';
import { GUIDES } from '@/lib/catalog';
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
  const dict = getDictionary(lang);
  return buildPageMetadata({
    locale: lang,
    subpath: '/guides/',
    title: dict.meta.guidesTitle,
    description: dict.meta.guidesDescription,
  });
}

export default async function GuidesIndexPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();

  const dict = getDictionary(lang);
  const copy = dict.guidesPage;

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: copy.heroTitle,
    description: dict.meta.guidesDescription,
    url: buildCanonicalUrl(`/${lang}/guides/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: GUIDES.map((guide, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: pickText(guide.title, lang),
        url: buildCanonicalUrl(`/${lang}/guides/${guide.slug}/`),
      })),
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: SITE_NAME,
        item: buildCanonicalUrl(`/${lang}/`),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: dict.nav.guides,
        item: buildCanonicalUrl(`/${lang}/guides/`),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([collectionJsonLd, breadcrumbJsonLd]),
        }}
      />
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 p-7 text-white shadow-sm sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.badge}
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {GUIDES.map((guide) => (
          <article
            key={guide.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  {pickText(guide.badge, lang)}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {guide.readMinutes} {copy.readTimeSuffix}
                </span>
              </div>

              <h2 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">
                <Link
                  href={`/${lang}/guides/${guide.slug}/`}
                  className="hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {pickText(guide.title, lang)}
                </Link>
              </h2>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {pickText(guide.summary, lang)}
              </p>

              <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {pickList(guide.keyTakeaways, lang)
                  .slice(0, 2)
                  .map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <ShieldCheck
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{pt}</span>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs text-slate-400">
                {copy.updatedLabel}: {guide.updatedAt}
              </span>
              <Link
                href={`/${lang}/guides/${guide.slug}/`}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                <span>{copy.readGuideCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <AdSlot slotId="guides-bottom-leaderboard" variant="horizontal" />
    </div>
  );
}
