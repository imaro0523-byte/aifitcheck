import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  Calculator,
  ChevronDown,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import {
  CLOUD_AI_CATALOG,
  DEVICES,
  HARDWARE_ROI_CATALOG,
  LOCAL_MODELS,
} from '@/lib/catalog';
import { getRoiUiCopy } from '@/lib/roi-data';
import { HardwareRoiCalculator } from '@/components/roi/HardwareRoiCalculator';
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
  const copy = getRoiUiCopy(lang);
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/roi/`),
    },
  };
}

export default async function HardwareRoiPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = getRoiUiCopy(lang);

  const webAppJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${SITE_NAME} — ${copy.heroTitle}`,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web',
    url: buildCanonicalUrl(`/${lang}/roi/`),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    description: copy.metaDescription,
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: copy.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([webAppJsonLd, faqJsonLd]),
        }}
      />

      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-teal-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-teal-300/40">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {copy.priceSyncedBadge}: {HARDWARE_ROI_CATALOG.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
      </section>

      {/* Reddit Tier Guide + Interactive Hardware vs Cloud Calculator + Auto Watchlist */}
      <HardwareRoiCalculator
        locale={lang}
        devices={DEVICES}
        models={LOCAL_MODELS}
        cloudServices={CLOUD_AI_CATALOG.services}
        hardwareCatalog={HARDWARE_ROI_CATALOG}
      />

      <AdSlot slotId="roi-mid-leaderboard" variant="horizontal" />

      {/* FAQ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {copy.faqTitle}
          </h2>
        </div>

        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {copy.faqs.map((faq, idx) => (
            <details key={idx} className="group py-4 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400">
                <span>{faq.q}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Share Bar */}
      <SocialShareBar
        locale={lang}
        url={buildCanonicalUrl(`/${lang}/roi/`)}
        title={copy.metaTitle}
        hashtags={['LocalAI', 'MacMini', 'DGXSpark', 'AISpecLab']}
      />

      {/* Bottom CTAs */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.scannerCta}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.homeCardSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/${lang}/cloud-ai/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <span>{copy.cloudGuideCta}</span>
          </Link>
          <Link
            href={`/${lang}/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
          >
            <span>{copy.scannerCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <AdSlot slotId="roi-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
