import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Download } from 'lucide-react';
import { NEWS_ISSUES, RANKINGS, TRENDS_CATALOG } from '@/lib/catalog';
import { macCopy } from '@/lib/mac-copy';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { trendHistory } from '@/lib/trend-history';
import { compareCopy } from '@/lib/compare';
import { TrendHistory } from './TrendHistory';
import { localizeForClient } from '@/lib/localize';
import { getTrendsUiCopy } from '@/lib/trends-i18n';
import { translateUi } from '@/lib/ui-text';
import type { Locale } from '@/types/schema';

export function TrendBoard({ lang }: { lang: Locale }) {
  const groups = TRENDS_CATALOG.searchTrends ?? [];
  const history = trendHistory(NEWS_ISSUES, lang);
  const copy = macCopy(lang);
  const news = translateUi(lang, getNewsUiCopy(lang));
  const rankings = translateUi(lang, getRankingsUiCopy(lang));
  const feed = RANKINGS.trendingFromApis;
  const models = feed.hfTrendingLocal.filter(m => m.downloads !== null)
    .sort((a,b) => Number(b.downloads) - Number(a.downloads)).slice(0, 5);
  const listings = [...feed.openRouterNewest].sort((a,b) => b.created.localeCompare(a.created)).slice(0, 5);
  const fmt = new Intl.NumberFormat(lang);
  return (
    <section className="space-y-4">
      <TrendHistory history={history} locale={lang} labels={compareCopy(lang)} share={copy.share}
        groups={localizeForClient(groups,lang)} copy={translateUi(lang,getTrendsUiCopy(lang))}
        news={{categories:news.categories,emptyResults:news.emptyResults,allCategories:news.allCategories}} />
      <div className="grid gap-4 md:grid-cols-2">
        {models.length > 0 && <div className="min-w-0 rounded-2xl bg-slate-950 p-5 text-white">
          <h2 className="flex items-center gap-2 font-bold"><Download className="size-4" /> {rankings.liveDownloadsLabel}</h2>
          <p className="mb-3 text-xs text-slate-300">Hugging Face · {copy.downloads} ↓</p>
          {models.map(m => (
            <a key={m.id} href={m.url} className="relative flex justify-between gap-2 py-2.5 text-xs hover:underline" dir="ltr">
              <span className="truncate">{m.id}</span><strong>{fmt.format(Number(m.downloads))}</strong>
              <span className="absolute bottom-0 left-0 h-0.5 bg-emerald-400"
                style={{width: `${100 * Number(m.downloads) / Math.max(1,Number(models[0].downloads))}%`}} />
            </a>
          ))}
        </div>}
        {listings.length > 0 && <div className="min-w-0 rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
          <h2 className="font-bold">OpenRouter · {copy.listings}</h2>
          <Link className="mb-3 block text-xs text-blue-600 dark:text-blue-300" href={`/${lang}/rankings/`}>{rankings.navLabel} →</Link>
          {listings.map(m => (
            <a key={m.id} dir="ltr" href={`https://openrouter.ai/${m.id}`} className="flex items-center gap-2 py-2.5 text-xs hover:underline">
              <span className="flex-1 truncate">{m.name}</span><time>{m.created}</time><ArrowUpRight className="size-3" />
            </a>
          ))}
        </div>}
      </div>
    </section>
  );
}
