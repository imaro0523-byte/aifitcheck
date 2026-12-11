'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  Gamepad2,
  GraduationCap,
  Lightbulb,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  AiTrendCategory,
  Locale,
  TrendsCatalog,
} from '@/types/schema';
import { AI_TREND_CATEGORIES } from '@/types/schema';
import { pickList, pickText } from '@/lib/i18n';
import { getTrendsUiCopy } from '@/lib/trends-i18n';

interface TrendsExplorerProps {
  locale: Locale;
  catalog: TrendsCatalog;
}

const CATEGORY_ICON: Record<AiTrendCategory, typeof Gamepad2> = {
  'vibe-coding-games': Gamepad2,
  'ai-side-hustle': TrendingUp,
  'free-courses': GraduationCap,
  'ai-tips': Lightbulb,
};

const CATEGORY_BADGE_STYLE: Record<AiTrendCategory, string> = {
  'vibe-coding-games':
    'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  'ai-side-hustle':
    'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  'free-courses':
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'ai-tips':
    'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
};

export function TrendsExplorer({ locale, catalog }: TrendsExplorerProps) {
  const copy = getTrendsUiCopy(locale);
  const [activeCategory, setActiveCategory] = useState<'all' | AiTrendCategory>('all');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPlaybooks = useMemo(() => {
    return catalog.playbooks.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        pickText(item.title, locale),
        pickText(item.summary, locale),
        pickText(item.realityCheck, locale),
        ...pickList(item.actionSteps, locale),
        ...item.officialLinks.map((l) => l.label),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeCategory, catalog.playbooks, locale, normalizedQuery]);

  const filteredPulse = useMemo(() => {
    const prefersKo = locale === 'ko';
    const list = (catalog.livePulse || []).filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!normalizedQuery) return true;
      return `${item.title} ${item.source}`.toLowerCase().includes(normalizedQuery);
    });
    // Prioritize matching language first while keeping global items visible
    return [...list].sort((a, b) => {
      const aMatch = (prefersKo ? a.lang === 'ko' : a.lang === 'en') ? 0 : 1;
      const bMatch = (prefersKo ? b.lang === 'ko' : b.lang === 'en') ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return b.publishedAt.localeCompare(a.publishedAt);
    });
  }, [activeCategory, catalog.livePulse, locale, normalizedQuery]);

  return (
    <div className="space-y-8">
      {/* Filter Tabs + Instant Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                activeCategory === 'all'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.allCategories}</span>
            </button>

            {AI_TREND_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON[cat];
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.categories[cat]}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 ps-9 pe-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>
      </section>

      {/* Curated Zero-Hype Playbooks */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {copy.playbooksTitle}
          </h2>
        </div>

        {filteredPlaybooks.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {copy.emptyResults}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {filteredPlaybooks.map((item) => {
              const Icon = CATEGORY_ICON[item.category];
              const steps = pickList(item.actionSteps, locale);
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${CATEGORY_BADGE_STYLE[item.category]}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{pickText(item.badge, locale)}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {pickText(item.costLabel, locale)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {copy.difficultyLabels[item.difficulty]}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-3 text-lg font-extrabold leading-snug text-slate-900 dark:text-white">
                      {pickText(item.title, locale)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {pickText(item.summary, locale)}
                    </p>

                    {/* Action Steps */}
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {copy.actionStepsTitle}
                      </p>
                      <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {steps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Brutally Honest Reality Check */}
                    <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <p>{pickText(item.realityCheck, locale)}</p>
                    </div>
                  </div>

                  {/* Official Links + Internal Tool CTA */}
                  <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {copy.officialLinksLabel}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {item.officialLinks.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-400"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                        </a>
                      ))}

                      {item.relatedInternalPath && (
                        <Link
                          href={`/${locale}${item.relatedInternalPath}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300"
                        >
                          <span>{copy.relatedToolCta}</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Auto-Synced Live Hot Trends Pulse */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {copy.livePulseTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {copy.livePulseSubtitle}
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {copy.lastSyncedLabel}: {catalog.lastSynced}
          </span>
        </div>

        {filteredPulse.length === 0 ? (
          <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            {copy.livePulseEmpty}
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredPulse.slice(0, 12).map((pulse) => (
              <a
                key={pulse.id}
                href={pulse.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-indigo-500 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${CATEGORY_BADGE_STYLE[pulse.category]}`}
                    >
                      {copy.categories[pulse.category]}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {pulse.publishedAt}
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900 dark:text-white">
                    {pulse.title}
                  </h3>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span className="truncate">{pulse.source}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-indigo-600 dark:text-indigo-400">
                    {copy.readSourceCta}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
