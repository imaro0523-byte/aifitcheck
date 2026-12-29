import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Flame,
  MessageCircle,
  Newspaper,
  Sparkles,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getNewsIssueBySlug, NEWS_ISSUES } from '@/lib/catalog';
import { pickList, pickText } from '@/lib/i18n';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  const params: Array<{ lang: string; slug: string }> = [];
  for (const lang of SUPPORTED_LOCALES) {
    for (const issue of NEWS_ISSUES) {
      params.push({ lang, slug: issue.slug });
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
  const issue = getNewsIssueBySlug(slug);
  if (!issue) return {};

  return buildPageMetadata({
    locale: lang,
    subpath: `/news/${issue.slug}/`,
    title: pickText(issue.title, lang),
    description: pickText(issue.subtitle, lang),
    type: 'article',
    publishedTime: issue.date,
    modifiedTime: issue.date,
  });
}

export default async function NewsIssueDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const issueIndex = NEWS_ISSUES.findIndex((i) => i.slug === slug);
  if (issueIndex === -1) {
    notFound();
  }

  const issue = NEWS_ISSUES[issueIndex];
  const newerIssue = issueIndex > 0 ? NEWS_ISSUES[issueIndex - 1] : null;
  const olderIssue =
    issueIndex < NEWS_ISSUES.length - 1 ? NEWS_ISSUES[issueIndex + 1] : null;

  const copy = getNewsUiCopy(lang);
  const title = pickText(issue.title, lang);
  const subtitle = pickText(issue.subtitle, lang);
  const tldr = pickList(issue.tldr, lang);

  const ogImageUrl = buildCanonicalUrl(lang === 'ko' ? '/og-image-ko.png' : '/og-image.png');
  const newsArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: subtitle,
    image: ogImageUrl,
    datePublished: issue.date,
    dateModified: issue.date,
    mainEntityOfPage: buildCanonicalUrl(`/${lang}/news/${issue.slug}/`),
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: buildCanonicalUrl('/icon.svg') },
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
        name: copy.navLabel,
        item: buildCanonicalUrl(`/${lang}/news/`),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: title,
        item: buildCanonicalUrl(`/${lang}/news/${issue.slug}/`),
      },
    ],
  };

  return (
    <article className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([newsArticleJsonLd, breadcrumbJsonLd]),
        }}
      />

      {/* Breadcrumb Back Link */}
      <div>
        <Link
          href={`/${lang}/news/`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.backToNewsCta}</span>
        </Link>
      </div>

      {/* Newsletter Masthead Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-white">
            <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pickText(issue.badge, lang)}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{issue.date}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {issue.readingTimeMin} {copy.readTimeSuffix}
            </span>
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
          {subtitle}
        </p>

        {/* 3-Line TL;DR Box */}
        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
          <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{copy.tldrTitle}</span>
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {tldr.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                  {i + 1}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <AdSlot slotId="news-detail-top" variant="horizontal" />

      {/* Numbered Newsletter Stories */}
      <section aria-label={copy.storiesTitle} className="space-y-6">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {copy.storiesTitle}
        </h2>

        {issue.stories.map((story, idx) => (
          <div
            key={story.id}
            id={`story-${story.id}`}
            className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white dark:bg-blue-600">
                  0{idx + 1}
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  {copy.categories[story.category]}
                </span>
              </div>
              <a
                href={story.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <span>
                  {copy.sourceLabel}: {story.sourceName}
                </span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <h3 className="mt-3 text-lg font-extrabold leading-snug text-slate-900 sm:text-xl dark:text-white">
              {pickText(story.headline, lang)}
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base dark:text-slate-300">
              {pickText(story.summary, lang)}
            </p>

            {/* Real-User Reaction + Hardware Takeaway 2-column callout */}
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.communityReactionLabel}</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300">
                  {pickText(story.communityReaction, lang)}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.hardwareTakeawayLabel}</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300">
                  {pickText(story.hardwareTakeaway, lang)}
                </p>
              </div>
            </div>

            {(story.relatedDeviceSlug || story.relatedModelSlug) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                {story.relatedModelSlug && (
                  <Link
                    href={`/${lang}/model/${story.relatedModelSlug}/`}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <span>{copy.checkModelCta}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
                {story.relatedDeviceSlug && (
                  <Link
                    href={`/${lang}/device/${story.relatedDeviceSlug}/`}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    <span>{copy.checkDeviceCta}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Community Sentiment Pulse Card */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-6 shadow-xs sm:p-8 dark:border-indigo-900/60 dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
          <Flame className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <span>{copy.communityPulseTitle}</span>
        </h2>

        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/70">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {copy.hotDebateLabel}
          </p>
          <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-900 dark:text-white">
            {pickText(issue.communityPulse.hotDebate, lang)}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{copy.praisedLabel}</span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {pickText(issue.communityPulse.praised, lang)}
            </p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-900/60 dark:bg-rose-950/25">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>{copy.criticizedLabel}</span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {pickText(issue.communityPulse.criticized, lang)}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white dark:bg-slate-800">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            {copy.bottomLineLabel}
          </p>
          <p className="mt-1 text-sm font-semibold leading-relaxed">
            {pickText(issue.communityPulse.bottomLine, lang)}
          </p>
        </div>

        {issue.sourcesTracked.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {issue.sourcesTracked.map((src) => (
              <span
                key={src}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                {src}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Previous / Next Issue Pagination */}
      {(olderIssue || newerIssue) && (
        <nav
          aria-label="Newsletter issue navigation"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {olderIssue ? (
            <Link
              href={`/${lang}/news/${olderIssue.slug}/`}
              className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.previousIssueLabel} ({olderIssue.date})
              </span>
              <p className="mt-1 line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                {pickText(olderIssue.title, lang)}
              </p>
            </Link>
          ) : (
            <div />
          )}

          {newerIssue && (
            <Link
              href={`/${lang}/news/${newerIssue.slug}/`}
              className="rounded-xl border border-slate-200 bg-white p-4 text-end transition hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                {copy.nextIssueLabel} ({newerIssue.date})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <p className="mt-1 line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                {pickText(newerIssue.title, lang)}
              </p>
            </Link>
          )}
        </nav>
      )}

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

      <AdSlot slotId="news-detail-bottom" variant="rectangle" />
    </article>
  );
}
