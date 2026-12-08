import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  isValidLocale,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickList, pickText } from '@/lib/i18n';
import { CLOUD_AI_CATALOG } from '@/lib/catalog';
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
  return {
    title: dict.meta.cloudAiTitle,
    description: dict.meta.cloudAiDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/cloud-ai/`),
    },
  };
}

export default async function CloudAiPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const dict = getDictionary(lang);
  const copy = dict.cloudAiPage;
  const freeServices = CLOUD_AI_CATALOG.services.filter((s) =>
    s.tiers.includes('free-combo')
  );
  const proServices = CLOUD_AI_CATALOG.services.filter(
    (s) => s.tiers.includes('pro-20') && s.proPriceMonthlyUsd !== null
  );

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-700 to-slate-900 p-7 text-white shadow-sm sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
          <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.badge}
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
      </section>

      {/* Section 1: 100% Free Tier Golden Combo */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            <span>🌱</span>
            <span>{copy.freeComboTitle}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {copy.freeComboSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {freeServices.map((svc) => (
            <article
              key={svc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {svc.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {svc.provider}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {svc.proPriceMonthlyUsd === null ? copy.freeForever : '$0 Free'}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {pickText(svc.freeTierHighlight, lang)}
                </p>

                <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {pickList(svc.bestFor, lang).map((item, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={svc.officialWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.officialWebButton}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  {svc.iosAppStoreUrl && (
                    <a
                      href={svc.iosAppStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
                    >
                      <span>{copy.iosButton}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {svc.androidPlayStoreUrl && (
                    <a
                      href={svc.androidPlayStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
                    >
                      <span>{copy.androidButton}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  {copy.verifiedLabel}: {svc.lastVerified}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <AdSlot slotId="cloud-mid-leaderboard" variant="horizontal" />

      {/* Section 2: $20/mo Pro Plan Comparison */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            <Sparkles className="h-6 w-6 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{copy.pro20Title}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {copy.pro20Subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {proServices.map((svc) => (
            <article
              key={`pro-${svc.id}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {svc.name}{' '}
                  <span className="text-xs font-medium text-slate-500">
                    ({svc.provider})
                  </span>
                </h3>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  ${svc.proPriceMonthlyUsd}
                  {copy.perMonth}
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {pickText(svc.proTierHighlight, lang)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Section 3: Local AI vs Cloud AI Comparison Matrix */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
          <Scale className="h-6 w-6 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{copy.matrixTitle}</span>
        </h2>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-200">
                  {copy.matrixColCriterion}
                </th>
                <th className="px-5 py-3.5 font-bold text-emerald-700 dark:text-emerald-400">
                  {copy.matrixColLocal}
                </th>
                <th className="px-5 py-3.5 font-bold text-blue-700 dark:text-blue-400">
                  {copy.matrixColCloud}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {CLOUD_AI_CATALOG.comparisonMatrix.map((row, idx) => (
                <tr key={idx} className="align-top">
                  <td className="px-5 py-4 font-semibold text-slate-900 dark:text-white">
                    {pickText(row.criterion, lang)}
                  </td>
                  <td
                    className={`px-5 py-4 text-slate-700 dark:text-slate-300 ${
                      row.winner === 'local'
                        ? 'bg-emerald-50/40 font-medium dark:bg-emerald-950/20'
                        : ''
                    }`}
                  >
                    {pickText(row.localAi, lang)}
                  </td>
                  <td
                    className={`px-5 py-4 text-slate-700 dark:text-slate-300 ${
                      row.winner === 'cloud'
                        ? 'bg-blue-50/40 font-medium dark:bg-blue-950/20'
                        : ''
                    }`}
                  >
                    {pickText(row.cloudAi, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: 10-Second Privacy Opt-Out Guide */}
      <section
        id="opt-out-guide"
        className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 sm:p-8 dark:border-emerald-900/60 dark:bg-emerald-950/20"
      >
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            <Lock className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{copy.optOutTitle}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {copy.optOutSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CLOUD_AI_CATALOG.services.map((svc) => (
            <article
              key={`optout-${svc.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {svc.name} ({svc.provider})
                </h3>
                {svc.optOutGuide.supported ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Opt-Out OK
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Caution
                  </span>
                )}
              </div>

              <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                <span className="mr-1.5 text-blue-600 dark:text-blue-400">
                  {copy.optOutPathLabel}:
                </span>
                {pickText(svc.optOutGuide.settingPath, lang)}
              </div>

              <ol className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {pickList(svc.optOutGuide.steps, lang).map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {i + 1}.
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <a
                href={svc.optOutGuide.privacyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <span>{copy.optOutPrivacyLink}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      </section>

      <AdSlot slotId="cloud-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
