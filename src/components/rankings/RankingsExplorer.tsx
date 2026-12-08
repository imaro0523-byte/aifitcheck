'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Brain,
  Cloud,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  Film,
  Flame,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  RANKING_CATEGORIES,
  type Locale,
  type RankedAiEntry,
  type RankingCategory,
  type RankingsCatalog,
} from '@/types/schema';
import { pickText } from '@/lib/i18n';
import { getRankingsUiCopy, type RankingViewMode } from '@/lib/rankings-i18n';

interface RankingsExplorerProps {
  locale: Locale;
  catalog: RankingsCatalog;
}

const CATEGORY_ICON: Record<RankingCategory, React.ReactNode> = {
  chat: <MessageSquare className="h-4 w-4" aria-hidden="true" />,
  reasoning: <Brain className="h-4 w-4" aria-hidden="true" />,
  coding: <Code2 className="h-4 w-4" aria-hidden="true" />,
  image: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
  audio: <Mic className="h-4 w-4" aria-hidden="true" />,
  video: <Film className="h-4 w-4" aria-hidden="true" />,
};

function rankBadgeStyle(rank: number): string {
  if (rank === 1) {
    return 'bg-amber-400 text-slate-950 ring-2 ring-amber-300/70';
  }
  if (rank === 2) {
    return 'bg-slate-300 text-slate-900 ring-2 ring-slate-200 dark:bg-slate-400';
  }
  if (rank === 3) {
    return 'bg-orange-200 text-orange-950 ring-2 ring-orange-200/70 dark:bg-orange-300';
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
}

function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function RankingCard({
  entry,
  locale,
}: {
  entry: RankedAiEntry;
  locale: Locale;
}) {
  const copy = getRankingsUiCopy(locale);
  const isLocal = entry.track === 'local';

  return (
    <article
      data-testid={`rank-card-${entry.id}`}
      className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition hover:shadow-md ${
        entry.rank === 1
          ? isLocal
            ? 'border-emerald-300 bg-gradient-to-b from-emerald-50/60 to-white dark:border-emerald-800 dark:from-emerald-950/30 dark:to-slate-900'
            : 'border-blue-300 bg-gradient-to-b from-blue-50/60 to-white dark:border-blue-800 dark:from-blue-950/30 dark:to-slate-900'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black shadow-xs ${rankBadgeStyle(
                entry.rank
              )}`}
            >
              #{entry.rank}
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold leading-snug text-slate-900 dark:text-white">
                {entry.name}
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {entry.provider} · {entry.licenseOrAccess}
              </p>
            </div>
          </div>

          {entry.rank === 1 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
              <Trophy className="h-3 w-3" aria-hidden="true" />
              <span>TOP #1</span>
            </span>
          )}
        </div>

        {/* Benchmark + Score pill */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Award className="h-3 w-3 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            {entry.primaryBenchmark}
          </span>
          <span
            className={`rounded-md px-2 py-1 font-bold ${
              isLocal
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
            }`}
          >
            {entry.scoreDisplay}
          </span>
        </div>

        {/* Highlight */}
        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {pickText(entry.highlight, locale)}
        </p>

        {/* Specs / Best For */}
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {isLocal ? copy.vramOrPriceLabel.local : copy.vramOrPriceLabel.cloud}
            </p>
            <p className="mt-0.5 font-bold text-slate-900 dark:text-white">
              {entry.minVramOrPrice}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Best For
            </p>
            <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
              {pickText(entry.bestFor, locale)}
            </p>
          </div>
        </div>

        {/* Auto-Synced Live Metrics */}
        {entry.liveMetrics &&
          (entry.liveMetrics.hfDownloads || entry.liveMetrics.contextLength) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {typeof entry.liveMetrics.hfDownloads === 'number' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <Download className="h-3 w-3" aria-hidden="true" />
                  {copy.liveDownloadsLabel}:{' '}
                  {formatCompactNumber(entry.liveMetrics.hfDownloads)}
                </span>
              )}
              {typeof entry.liveMetrics.contextLength === 'number' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                  {copy.liveContextLabel}:{' '}
                  {formatCompactNumber(entry.liveMetrics.contextLength)} tok
                </span>
              )}
            </div>
          )}
      </div>

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {isLocal && entry.localModelSlug ? (
          <Link
            href={`/${locale}/model/${entry.localModelSlug}/`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.checkMyPcCta}</span>
          </Link>
        ) : !isLocal ? (
          <Link
            href={`/${locale}/cloud-ai/`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.cloudGuideCta}</span>
          </Link>
        ) : (
          <Link
            href={`/${locale}/`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.checkMyPcCta}</span>
          </Link>
        )}

        <a
          href={entry.officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>{copy.officialSiteCta}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export function RankingsExplorer({ locale, catalog }: RankingsExplorerProps) {
  const [activeCategory, setActiveCategory] = useState<RankingCategory>('chat');
  const [viewMode, setViewMode] = useState<RankingViewMode>('all');
  const copy = useMemo(() => getRankingsUiCopy(locale), [locale]);

  const combinedEntries = useMemo(
    () =>
      catalog.entries
        .filter(
          (e) =>
            e.category === activeCategory && typeof e.combinedRank === 'number'
        )
        .sort((a, b) => (a.combinedRank ?? 99) - (b.combinedRank ?? 99)),
    [catalog.entries, activeCategory]
  );

  const localEntries = useMemo(
    () =>
      catalog.entries
        .filter((e) => e.category === activeCategory && e.track === 'local')
        .sort((a, b) => a.rank - b.rank),
    [catalog.entries, activeCategory]
  );

  const cloudEntries = useMemo(
    () =>
      catalog.entries
        .filter((e) => e.category === activeCategory && e.track === 'cloud')
        .sort((a, b) => a.rank - b.rank),
    [catalog.entries, activeCategory]
  );

  const sources = catalog.sources[activeCategory] ?? [];
  const trendingHf = catalog.trendingFromApis?.hfTrendingLocal ?? [];
  const newestOr = catalog.trendingFromApis?.openRouterNewest ?? [];

  const showCombined = viewMode === 'all' || viewMode === 'combined';
  const showLocal = viewMode === 'all' || viewMode === 'local';
  const showCloud = viewMode === 'all' || viewMode === 'cloud';

  return (
    <div className="space-y-6">
      {/* Category Tabs + View Mode Switcher */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div role="tablist" className="flex gap-2 overflow-x-auto pb-1">
          {RANKING_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={active}
                data-testid={`ranking-tab-${cat}`}
                onClick={() => setActiveCategory(cat)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                }`}
              >
                {CATEGORY_ICON[cat]}
                <span>{copy.categories[cat]}</span>
              </button>
            );
          })}
        </div>

        {/* View Mode + Authoritative Sources */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'combined', 'local', 'cloud'] as RankingViewMode[]).map(
              (mode) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`ranking-mode-${mode}`}
                  onClick={() => setViewMode(mode)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === mode
                      ? mode === 'local'
                        ? 'bg-emerald-600 text-white'
                        : mode === 'combined'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {copy.viewModes[mode]}
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-500 dark:text-slate-400">
              {copy.sourcesLabel}:
            </span>
            {sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                title={src.metric}
                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <span>{src.name}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Unified Combined Ranking (Local + Cloud Top 5 Head-to-Head) */}
      {showCombined && combinedEntries.length > 0 && (
        <section
          data-testid="ranking-track-combined"
          className="space-y-4 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-blue-50/40 p-5 shadow-xs sm:p-6 dark:border-indigo-900/60 dark:from-indigo-950/25 dark:via-slate-900 dark:to-slate-900"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {copy.trackHeaders.combinedTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {copy.trackHeaders.combinedSubtitle}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/80">
            {combinedEntries.map((entry) => {
              const isLocal = entry.track === 'local';
              const cRank = entry.combinedRank ?? entry.rank;
              return (
                <div
                  key={`combined-${entry.id}`}
                  data-testid={`combined-row-${cRank}`}
                  className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-900/60"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:items-center">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black ${rankBadgeStyle(
                        cRank
                      )}`}
                    >
                      #{cRank}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {entry.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isLocal
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                          }`}
                        >
                          {isLocal ? (
                            <Cpu className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Cloud className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>
                            {isLocal
                              ? copy.trackBadges.local
                              : copy.trackBadges.cloud}
                          </span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {entry.provider} · {entry.scoreDisplay} ·{' '}
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {entry.minVramOrPrice}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 ps-11 sm:ps-0">
                    {isLocal && entry.localModelSlug && (
                      <Link
                        href={`/${locale}/model/${entry.localModelSlug}/`}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        {copy.checkMyPcCta}
                      </Link>
                    )}
                    <a
                      href={entry.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
                    >
                      <span>{copy.officialSiteCta}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Separate Existing Local AI & Cloud AI Rankings */}
      {(showLocal || showCloud) && (
        <div
          className={`grid grid-cols-1 gap-6 ${
            showLocal && showCloud ? 'lg:grid-cols-2' : ''
          }`}
        >
          {showLocal && (
            <section
              data-testid="ranking-track-local"
              className="space-y-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/15"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                  <Cpu className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {copy.trackHeaders.localTitle}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {copy.trackHeaders.localSubtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {localEntries.map((entry) => (
                  <RankingCard key={entry.id} entry={entry} locale={locale} />
                ))}
              </div>
            </section>
          )}

          {showCloud && (
            <section
              data-testid="ranking-track-cloud"
              className="space-y-4 rounded-2xl border border-blue-200/80 bg-blue-50/30 p-5 dark:border-blue-900/50 dark:bg-blue-950/15"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                  <Cloud className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {copy.trackHeaders.cloudTitle}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {copy.trackHeaders.cloudSubtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {cloudEntries.map((entry) => (
                  <RankingCard key={entry.id} entry={entry} locale={locale} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Live Auto-Synced Trending & New Frontier Releases Feed */}
      {(trendingHf.length > 0 || newestOr.length > 0) && (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {trendingHf.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <span>{copy.hfTrendingTitle}</span>
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {trendingHf.slice(0, 6).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    >
                      {item.id}
                    </a>
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">
                      {item.downloads
                        ? `⬇ ${formatCompactNumber(item.downloads)}`
                        : ''}
                      {item.likes ? ` · ♥ ${formatCompactNumber(item.likes)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {newestOr.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>{copy.openRouterNewTitle}</span>
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {newestOr.slice(0, 6).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">
                      {item.created}
                      {item.contextLength
                        ? ` · ${formatCompactNumber(item.contextLength)} ctx`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Auto-Update Transparency Box */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <RefreshCw className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{copy.autoSyncPanelTitle}</span>
          </h2>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            {copy.lastSyncedLabel}: {catalog.lastSynced}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {copy.autoSyncPanelBody}
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {pickText(catalog.methodologyNote, locale)}
        </p>
      </section>
    </div>
  );
}
