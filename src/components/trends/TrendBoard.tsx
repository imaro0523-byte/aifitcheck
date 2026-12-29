import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Download, Radio } from 'lucide-react';
import { NEWS_ISSUES, RANKINGS } from '@/lib/catalog';
import { pickText } from '@/lib/i18n';
import { macCopy } from '@/lib/mac-copy';
import { getNewsUiCopy } from '@/lib/news-i18n';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { trendWindow } from '@/lib/trend-window';
import { translateUi } from '@/lib/ui-text';
import type { Locale } from '@/types/schema';

export function TrendBoard({ lang }: { lang: Locale }) {
  const report = trendWindow(NEWS_ISSUES);
  const copy = macCopy(lang);
  const news = translateUi(lang, getNewsUiCopy(lang));
  const rankings = translateUi(lang, getRankingsUiCopy(lang));
  const feed = RANKINGS.trendingFromApis;
  const models = feed.hfTrendingLocal.filter(m => m.downloads !== null)
    .sort((a,b) => Number(b.downloads) - Number(a.downloads)).slice(0, 5);
  const listings = [...feed.openRouterNewest].sort((a,b) => b.created.localeCompare(a.created)).slice(0, 5);
  const max = Math.max(1, ...(report?.topics.flatMap(t => t.days.map(d => d.count)) ?? []));
  const fmt = new Intl.NumberFormat(lang);
  return (
    <section className="space-y-4">
      {report && report.total > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Radio className="size-5 shrink-0 text-blue-600" />{copy.share}
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span>{copy.week}</span>
            <bdi dir="ltr">{report.range} (n={report.total})</bdi>
            <bdi dir="ltr">{report.priorRange} (n={report.previous})</bdi>
          </div>
          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-700">
            {report.topics.map(t => {
              const diff = t.prior == null || t.share == null ? null : t.share - t.prior;
              return (
                <details key={t.category} className="group" open={t === report.topics[0]}>
                  <summary className="flex cursor-pointer list-none items-center gap-3 py-3 text-xs sm:text-sm">
                    <div className="min-w-0 flex-1 font-bold">
                      {news.categories[t.category]} <span className="font-normal text-slate-500 dark:text-slate-400">({t.count}/{report.total})</span>
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <span className="block h-full rounded-full bg-blue-600" style={{ width: `${t.share}%` }} />
                      </span>
                    </div>
                    <span dir="ltr" className="hidden h-9 w-28 items-end gap-1 sm:flex">
                      {t.days.map(d => <span key={d.date} title={`${d.date} · ${d.published ? d.count : '—'}`}
                        className="flex-1 rounded-t-sm bg-teal-500" style={{height: d.published ? 2 + 32*d.count/max : 0}} />)}
                    </span>
                    <span className="w-20 text-end tabular-nums">
                      <b dir="ltr">{t.share}%</b>
                      <span className={`block text-xs ${diff && diff > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                        {diff == null ? '—' : <bdi dir="ltr">{t.prior}% {diff > 0 ? '↗' : diff < 0 ? '↘' : '→'} {t.share}%</bdi>}
                      </span>
                    </span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950">
                    {!t.latest.length && <p>{news.emptyResults}</p>}
                    {t.latest.map(({ story, slug, date }) => (
                      <Link key={slug + story.id} href={`/${lang}/news/${slug}/#story-${story.id}`}
                        className="block hover:text-blue-600 hover:underline">
                        <time className="me-2 text-xs text-slate-500 dark:text-slate-400">{date}</time>
                        {!story.headline[lang] && <span className="me-1 text-xs">EN</span>}
                        <bdi lang={story.headline[lang] ? lang : 'en'}>{pickText(story.headline, lang)}</bdi> ↗
                      </Link>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      )}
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
