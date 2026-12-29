import { getHomeCopy } from '@/lib/home-i18n';
import { translateUi } from '@/lib/ui-text';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookOpen, Calculator, ChevronDown, Flame, HelpCircle, Newspaper } from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickText } from '@/lib/i18n';
import { localizeForClient } from '@/lib/localize';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { getRoiUiCopy } from '@/lib/roi-data';
import { getTrendsUiCopy } from '@/lib/trends-i18n';
import {
  CLOUD_AI_CATALOG,
  DEVICES,
  getPopularDevices,
  GUIDES,
  LOCAL_MODELS,
  NEWS_ISSUES,
  TRENDS_CATALOG,
} from '@/lib/catalog';
import { HomeDashboard } from '@/components/home/HomeDashboard';
import { CompareLinks } from '@/components/CompareLinks';
import { trendWindow } from '@/lib/trend-window';
import { macCopy } from '@/lib/mac-copy';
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
    subpath: '/',
    title: dict.meta.siteTitle,
    description: dict.meta.siteDescription,
  });
}

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const dict = getDictionary(lang);
  const newsCopy = translateUi(lang, getNewsUiCopy(lang));
  const roiCopy = translateUi(lang, getRoiUiCopy(lang));
  const trendsCopy = translateUi(lang, getTrendsUiCopy(lang));
  const week = trendWindow(NEWS_ISSUES);
  const popularDevices = getPopularDevices(12);
  const topModels = LOCAL_MODELS.slice(0, 12);

  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Windows, macOS, Linux, iOS, Android',
    url: buildCanonicalUrl(`/${lang}/`),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    description: dict.meta.siteDescription,
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: dict.seoHome.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([softwareJsonLd, faqJsonLd]),
        }}
      />

      <HomeDashboard
        copy={getHomeCopy(lang)}
        locale={lang}
        dict={dict}
        devices={localizeForClient(DEVICES, lang)}
        models={localizeForClient(LOCAL_MODELS, lang)}
        cloudServices={localizeForClient(CLOUD_AI_CATALOG.services, lang)}
        goalPlaybooks={localizeForClient(
          TRENDS_CATALOG.playbooks.flatMap(({ title, hardwareReq }) =>
            hardwareReq ? [{ title, hardwareReq }] : []
          ),
          lang
        )}
        midEditorialSlot={
          <div className="space-y-6">
            <CompareLinks lang={lang} />
            {/* Hardware ROI Calculator + AI Practical Trends Feature Strip */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Link
                href={`/${lang}/roi/`}
                className="group flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/60 via-white to-blue-50/40 p-6 shadow-xs transition hover:border-teal-500 hover:shadow-md dark:border-teal-900/60 dark:from-teal-950/30 dark:via-slate-900 dark:to-slate-900"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-[11px] font-extrabold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                    {roiCopy.homeCardBadge}
                  </span>
                  <h2 className="mt-3 text-lg font-extrabold leading-snug text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                    {roiCopy.homeCardTitle}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {roiCopy.homeCardSubtitle}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-700 dark:text-teal-400">
                  <span>{roiCopy.homeCardCta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                href={`/${lang}/trends/`}
                className="group flex flex-col justify-between rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/60 via-white to-amber-50/40 p-6 shadow-xs transition hover:border-violet-500 hover:shadow-md dark:border-violet-900/60 dark:from-violet-950/30 dark:via-slate-900 dark:to-slate-900"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-[11px] font-extrabold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    {trendsCopy.homeCardBadge}
                  </span>
                  <h2 className="mt-3 text-lg font-extrabold leading-snug text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-300">
                    {trendsCopy.navLabel} · {macCopy(lang).week}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {week?.total ? macCopy(lang).share : trendsCopy.homeCardSubtitle}
                  </p>
                  {week && week.total > 0 && week.topics.slice(0, 3).map(topic => (
                    <div key={topic.category} className="mt-2 flex items-center gap-2 text-xs">
                      <span className="flex-1">{newsCopy.categories[topic.category]}</span>
                      <span className="w-24 rounded bg-slate-200 dark:bg-slate-700">
                        <span className="block h-1.5 rounded bg-violet-500" style={{width: `${topic.share}%`}} />
                      </span>
                      <bdi dir="ltr">{topic.prior != null && `${topic.prior}% → `}{topic.share}%</bdi>
                    </div>
                  ))}
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-violet-700 dark:text-violet-400">
                  <span>{trendsCopy.homeCardCta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </section>

            {/* CLS = 0.00 AdSense Leaderboard */}
            <AdSlot slotId="home-mid-leaderboard" variant="horizontal" />

            {/* Bottom Rich SEO Guide */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {dict.seoHome.guideTitle}
                </h2>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
                {dict.seoHome.guideSections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {sec.heading}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {sec.body}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Featured Editorial Guides Strip (E-E-A-T & Internal Discovery) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {dict.guidesPage.heroTitle}
                  </h2>
                </div>
                <Link
                  href={`/${lang}/guides/`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <span>
                    {dict.guidesPage.readGuideCta} ({GUIDES.length})
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {GUIDES.slice(0, 4).map((g) => (
                  <Link
                    key={g.slug}
                    href={`/${lang}/guides/${g.slug}/`}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-500 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-900"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                        {pickText(g.badge, lang)}
                      </span>
                      <h3 className="mt-1.5 line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">
                        {pickText(g.title, lang)}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {pickText(g.summary, lang)}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                      <span>{dict.guidesPage.readGuideCta}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* Daily AI Newsletter & Community Briefing Strip */}
            {NEWS_ISSUES.length > 0 && (
              <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/40 via-white to-blue-50/30 p-6 shadow-xs sm:p-8 dark:border-indigo-900/50 dark:from-indigo-950/20 dark:via-slate-900 dark:to-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                      <Newspaper className="h-5 w-5" aria-hidden="true" />
                      <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                        {newsCopy.homeStripTitle}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {newsCopy.homeStripSubtitle}
                    </p>
                  </div>
                  <Link
                    href={`/${lang}/news/`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <span>
                      {newsCopy.viewAllIssuesCta} ({NEWS_ISSUES.length})
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {NEWS_ISSUES.slice(0, 3).map((issue) => (
                    <Link
                      key={issue.slug}
                      href={`/${lang}/news/${issue.slug}/`}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-500 hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/70 dark:hover:bg-slate-900"
                    >
                      <div>
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                          {pickText(issue.badge, lang)}
                        </span>
                        <h3 className="mt-1.5 line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">
                          {pickText(issue.title, lang)}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {pickText(issue.subtitle, lang)}
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        <span>{newsCopy.readFullIssueCta}</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        }
      />

      {/* FAQ Accordion */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {dict.seoHome.faqTitle}
          </h2>
        </div>

        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {dict.seoHome.faqs.map((item, idx) => (
            <details key={idx} className="group py-4 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400">
                <span>{item.q}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Programmatic SEO Internal Links Hub */}
      <section
        aria-label="Popular Hardware & Models"
        className="grid grid-cols-1 gap-6 md:grid-cols-2"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {dict.devicePicker.quickPopularLabel}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {popularDevices.map((d) => (
              <Link
                key={d.slug}
                href={`/${lang}/device/${d.slug}/`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {d.shortName}
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {dict.deviceDetail.compatibleModelsTitle}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {topModels.map((m) => (
              <Link
                key={m.slug}
                href={`/${lang}/model/${m.slug}/`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {m.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CLS = 0.00 Bottom Rectangle Ad Slot */}
      <AdSlot slotId="home-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
