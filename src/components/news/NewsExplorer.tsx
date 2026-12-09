'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  Newspaper,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  NEWS_STORY_CATEGORIES,
  type DailyNewsIssue,
  type Locale,
  type NewsStoryCategory,
} from '@/types/schema';
import { pickList, pickText } from '@/lib/i18n';
import { getNewsUiCopy } from '@/lib/news-i18n';

interface NewsExplorerProps {
  locale: Locale;
  issues: DailyNewsIssue[];
}

function categoryBadgeStyle(cat: NewsStoryCategory): string {
  switch (cat) {
    case 'local-ai':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900';
    case 'cloud-ai':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900';
    case 'hardware':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
    case 'coding-agent':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-900';
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900';
  }
}

export function NewsExplorer({ locale, issues }: NewsExplorerProps) {
  const copy = useMemo(() => getNewsUiCopy(locale), [locale]);
  const [selectedCategory, setSelectedCategory] = useState<'all' | NewsStoryCategory>('all');
  const [query, setQuery] = useState('');

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((issue) => {
      if (
        selectedCategory !== 'all' &&
        !issue.stories.some((s) => s.category === selectedCategory)
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        pickText(issue.title, locale),
        pickText(issue.subtitle, locale),
        issue.date,
        ...pickList(issue.tldr, locale),
        ...issue.stories.map((s) => pickText(s.headline, locale)),
        ...issue.stories.map((s) => pickText(s.summary, locale)),
        ...issue.sourcesTracked,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [issues, selectedCategory, query, locale]);

  const latestIssue = filteredIssues[0] ?? null;
  const archiveIssues = filteredIssues.slice(1);

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            data-testid="news-search-input"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pe-4 ps-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            data-testid="news-cat-all"
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {copy.allCategories}
          </button>
          {NEWS_STORY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              data-testid={`news-cat-${cat}`}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {copy.categories[cat]}
            </button>
          ))}
        </div>
      </div>

      {filteredIssues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {copy.emptyResults}
          </p>
        </div>
      ) : (
        <>
          {/* Featured Latest Newsletter Card */}
          {latestIssue && (
            <article
              data-testid="latest-news-card"
              className="overflow-hidden rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-emerald-50/40 p-6 shadow-xs sm:p-8 dark:border-blue-900/70 dark:from-blue-950/30 dark:via-slate-900 dark:to-emerald-950/20"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-white">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.latestIssueBadge}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>{latestIssue.date}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {latestIssue.readingTimeMin} {copy.readTimeSuffix}
                  </span>
                </span>
              </div>

              <h2 className="mt-4 text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl dark:text-white">
                <Link
                  href={`/${locale}/news/${latestIssue.slug}/`}
                  className="hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {pickText(latestIssue.title, locale)}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {pickText(latestIssue.subtitle, locale)}
              </p>

              {/* 3-Line TL;DR */}
              <div className="mt-5 rounded-xl border border-slate-200/80 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.tldrTitle}</span>
                </p>
                <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                  {pickList(latestIssue.tldr, locale).map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-black text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Topic Tags + Community Hot Debate Preview */}
              <div className="mt-5 flex flex-col gap-4 border-t border-slate-200/80 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  {Array.from(new Set(latestIssue.stories.map((s) => s.category))).map(
                    (cat) => (
                      <span
                        key={cat}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${categoryBadgeStyle(
                          cat
                        )}`}
                      >
                        {copy.categories[cat]}
                      </span>
                    )
                  )}
                </div>

                <Link
                  href={`/${locale}/news/${latestIssue.slug}/`}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700"
                >
                  <span>{copy.readFullIssueCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          )}

          {/* Past Newsletter Issues Archive */}
          {archiveIssues.length > 0 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {archiveIssues.map((issue) => (
                <article
                  key={issue.slug}
                  data-testid={`news-card-${issue.slug}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-blue-600 dark:text-blue-400">
                        {pickText(issue.badge, locale)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {issue.readingTimeMin} {copy.readTimeSuffix}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-lg font-extrabold leading-snug text-slate-900 dark:text-white">
                      <Link
                        href={`/${locale}/news/${issue.slug}/`}
                        className="hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {pickText(issue.title, locale)}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {pickText(issue.subtitle, locale)}
                    </p>

                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950/70 dark:text-slate-300">
                      <Flame
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2 leading-relaxed">
                        {pickText(issue.communityPulse.hotDebate, locale)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set(issue.stories.map((s) => s.category)))
                        .slice(0, 3)
                        .map((cat) => (
                          <span
                            key={cat}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${categoryBadgeStyle(
                              cat
                            )}`}
                          >
                            {copy.categories[cat]}
                          </span>
                        ))}
                    </div>
                    <Link
                      href={`/${locale}/news/${issue.slug}/`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <span>{copy.readFullIssueCta}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
