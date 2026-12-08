import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickList, pickText } from '@/lib/i18n';
import { getGuideBySlug, GUIDES } from '@/lib/catalog';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  const params: { lang: string; slug: string }[] = [];
  for (const lang of SUPPORTED_LOCALES) {
    for (const guide of GUIDES) {
      params.push({ lang, slug: guide.slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) return {};
  const guide = getGuideBySlug(slug);
  if (!guide) return {};

  return {
    title: pickText(guide.title, lang),
    description: pickText(guide.summary, lang),
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/guides/${guide.slug}/`),
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) notFound();
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const dict = getDictionary(lang);
  const copy = dict.guidesPage;
  const title = pickText(guide.title, lang);
  const summary = pickText(guide.summary, lang);
  const takeaways = pickList(guide.keyTakeaways, lang);

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    description: summary,
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: { '@type': 'Organization', name: SITE_NAME },
    mainEntityOfPage: buildCanonicalUrl(`/${lang}/guides/${guide.slug}/`),
  };

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <Link
        href={`/${lang}/guides/`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.backToGuides}</span>
      </Link>

      <header className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-9 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            {pickText(guide.badge, lang)}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {guide.readMinutes} {copy.readTimeSuffix}
          </span>
          <span className="text-slate-400">
            {copy.updatedLabel}: {guide.updatedAt}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl dark:text-white">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {summary}
        </p>
      </header>

      {/* Key Takeaways */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 dark:border-emerald-900/60 dark:bg-emerald-950/25">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{copy.keyTakeawaysTitle}</span>
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
          {takeaways.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <AdSlot slotId="guide-article-top" variant="horizontal" />

      {/* Body Sections */}
      <div className="space-y-6">
        {guide.sections.map((sec, idx) => (
          <section
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {pickText(sec.heading, lang)}
            </h2>
            <div className="mt-4 space-y-4 text-sm leading-7 text-slate-700 sm:text-base dark:text-slate-300">
              {pickList(sec.paragraphs, lang).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Scanner CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{dict.hero.title}</h2>
          <p className="mt-1 text-sm text-blue-100">{dict.hero.privacyBadge}</p>
        </div>
        <Link
          href={`/${lang}/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.tryScannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <AdSlot slotId="guide-article-bottom" variant="rectangle" />
    </article>
  );
}
