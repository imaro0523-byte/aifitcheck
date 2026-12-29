'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, ChartNoAxesCombined } from 'lucide-react';
import { NEWS_STORY_CATEGORIES, type Locale, type SearchTrendGroup } from '@/types/schema';
import { briefingGroups, periodsFor, type HistoryDay } from '@/lib/trend-history';
import type { compareCopy } from '@/lib/compare';
import type { NewsUiCopy } from '@/lib/news-i18n';
import type { TrendsUiCopy } from '@/lib/trends-i18n';
import { SearchTrendsChart } from './TrendsExplorer';

type Props = {
  history: HistoryDay[]; locale: Locale; groups: SearchTrendGroup[];
  labels: ReturnType<typeof compareCopy>; share: string;
  news: Pick<NewsUiCopy,'categories'|'emptyResults'|'allCategories'>;
  copy: TrendsUiCopy;
};

export function TrendHistory({history, locale, groups, labels, share, news, copy}:Props) {
  const [period,setPeriod] = useState<'daily'|'weekly'|'monthly'>(history.length ? 'daily' : 'monthly');
  const [index,setIndex] = useState<number|null>(null);
  const [group,setGroup] = useState(-1);
  const [focus,setFocus] = useState<string|null>(null);
  const points = periodsFor(history,period === 'weekly' ? 'weekly' : 'daily');
  const pos = index ?? points.length - 1;
  const selected = points[pos];
  const prior = points[pos-1];
  const active = briefingGroups[group];
  const colors = ['#059669','#2563eb','#d97706','#8b5cf6','#db2777'];
  const series = active ? active.terms.map((key,i) => ({key,label:key,color:colors[i]}))
    : NEWS_STORY_CATEGORIES.map((key,i) => ({key,label:news.categories[key],color:colors[i]}));
  const rows = series.map(s => {
    const matches = points.map(p => p.stories.filter(story => active ? story.terms.includes(s.key) : story.category === s.key));
    return {...s,matches};
  });
  const value = (n:number,total:number) => active ? n : Math.round(n*1000/total)/10;
  const format = (n:number,total:number) => total ? String(value(n,total)) + (active ? '' : '%') : '—';
  const max = active ? Math.max(1,...rows.flatMap(r=>r.matches.map(m=>m.length))) : 100;
  const url = active ? new URL('https://trends.google.com/trends/explore') : null;
  if (url && selected) {
    url.searchParams.set('q',active.terms.join(','));
    url.searchParams.set('date',selected.start+' '+selected.end);
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(['daily','weekly','monthly'] as const).map(k => (
          <button key={k} type="button" disabled={k === 'monthly' ? !groups.length : !history.length}
            aria-pressed={k === period} onClick={()=>{setPeriod(k);setIndex(null);setFocus(null);}}
            className="grow rounded-lg px-3 py-2.5 text-sm font-bold aria-pressed:bg-blue-600 aria-pressed:text-white disabled:opacity-40">
            {labels[k]}
          </button>
        ))}
      </div>
      {period === 'monthly' ? <SearchTrendsChart copy={copy} locale={locale} groups={groups}/> : selected && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-2">
            {[news.allCategories,...briefingGroups.map(g=>g.name)].map((label,i)=>(
              <button key={i} type="button" onClick={()=>{setGroup(i-1);setFocus(null);}} aria-pressed={group===i-1}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold aria-pressed:border-blue-500 aria-pressed:text-blue-600 dark:border-slate-700 dark:aria-pressed:text-blue-300">{label}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold"><ChartNoAxesCombined className="size-5 text-blue-600"/>{active ? labels.mentions : share}</h2>
            {url && <a href={url.href} className="text-xs font-bold text-blue-600 dark:text-blue-300" target="_blank" rel="noopener noreferrer">Google Trends ↗</a>}
          </div>
          <div className="flex items-center justify-between gap-2 text-sm font-bold" aria-live="polite">
            <span dir="ltr">{selected.start}{selected.start !== selected.end && ` – ${selected.end}`}</span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-300" dir="ltr">
              {selected.published ? `n=${selected.stories.length}${period === 'weekly' ? ` · ${selected.published}/7` : ''}` : labels.missing}
            </span>
          </div>
          <div className={period === 'daily' ? 'grid grid-cols-7 gap-1 sm:grid-cols-[repeat(14,1fr)]' : 'flex flex-wrap gap-1'} dir="ltr">
            {points.map((p,i) => <button key={p.start} type="button" aria-pressed={pos===i}
              aria-label={p.start+(p.start===p.end?'':' – '+p.end)} onClick={()=>setIndex(i)}
              className="min-w-0 flex-1 rounded-md bg-slate-100 px-0.5 py-2 text-[10px] tabular-nums aria-pressed:bg-blue-600 aria-pressed:text-white sm:text-xs dark:bg-slate-800">
              {p.start.slice(5).replace('-', '/')}
              <span className="mt-1 block text-[10px]">{p.published ? p.stories.length : '—'}</span>
            </button>)}
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {rows.map(r => {
              const hits = r.matches[pos];
              const expanded = focus === r.key;
              return <div key={r.key}>
                <button type="button" className="flex w-full items-center gap-2 py-3 text-start sm:gap-5" aria-expanded={expanded}
                  onClick={()=>setFocus(expanded?null:r.key)}>
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    {r.label} <small className="font-normal text-slate-500 dark:text-slate-400">{selected.published ? `(${hits.length}/${selected.stories.length})` : '—'}</small>
                  </span>
                  <span className="flex h-10 w-[30%] items-end gap-0.5 sm:gap-1" dir="ltr" aria-hidden="true">
                    {points.map((p,i) => {
                      const n = r.matches[i].length;
                      const v = p.stories.length ? value(n,p.stories.length) : 0;
                      return <span key={p.start} title={`${p.start} · ${format(n,p.stories.length)}`} className="flex-1 rounded-t-sm transition-[height] motion-reduce:transition-none"
                        style={{backgroundColor:r.color,opacity:i===pos?1:.35,height:p.published?2+v*37/max:0}}/>;
                    })}
                  </span>
                  <span className="w-14 text-end text-sm font-bold tabular-nums">
                    <bdi dir="ltr">{format(hits.length,selected.stories.length)}</bdi>
                    {prior && prior.stories.length > 0 && selected.stories.length > 0 && <small className="block font-normal text-slate-500 dark:text-slate-400" dir="ltr">
                      {format(r.matches[pos-1].length,prior.stories.length)} {value(hits.length,selected.stories.length) > value(r.matches[pos-1].length,prior.stories.length) ? '↗' : value(hits.length,selected.stories.length) < value(r.matches[pos-1].length,prior.stories.length) ? '↘' : '→'}
                    </small>}
                  </span>
                  <ChevronDown className={`size-4 ${expanded?'rotate-180':''}`}/>
                </button>
                {expanded && <div className="mb-3 max-h-56 space-y-2 overflow-auto rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
                  {!hits.length && (selected.published ? news.emptyResults : labels.missing)}
                  {hits.map(s=><Link key={s.href} href={s.href} className="block hover:text-blue-600 hover:underline">
                    {s.language!==locale && <small>EN </small>}<bdi lang={s.language}>{s.headline}</bdi><ArrowUpRight className="inline size-3"/>
                  </Link>)}
                </div>}
              </div>;
            })}
          </div>
        </div>
      )}
    </section>
  );
}
