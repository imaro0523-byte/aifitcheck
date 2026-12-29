'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Minus } from 'lucide-react';
import type { Locale } from '@/types/schema';

type Mac = { slug: string; name: string; ram: number; budget: number; speeds: number[] };
type Model = { slug: string; name: string; category: string; min: number; extra: number; quant: string };
type Props = {
  lang: Locale;
  macs: Mac[];
  models: Model[];
  labels: { chat: string; coding: string; budget: string; long: string; fits: string; heavy: string; count: string };
};

export function MacCompare({ lang, macs, models, labels }: Props) {
  const [a, setA] = useState('mac-mini-m4-16gb');
  const [b, setB] = useState('mac-studio-m5-max-128gb');
  const [category, setCategory] = useState<'chat' | 'coding'>('chat');
  const [long, setLong] = useState(false);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const initial = query.get('mac');
    if (initial && macs.some(m => m.slug === initial)) {
      if (initial === 'mac-studio-m5-max-128gb') setB('mac-mini-m4-16gb');
      setA(initial);
    }
    const other = query.get('compare');
    if (other && macs.some(m => m.slug === other)) setB(other);
    if (query.get('task') === 'coding') setCategory('coding');
    if (query.get('context') === 'long') setLong(true);
  }, [macs]);

  const pair = [a, b].map(slug => macs.find(m => m.slug === slug) ?? macs[0]);
  const rows = models.map((model, index) => ({
    ...model, index, required: Math.round((model.min + (long ? model.extra : 0)) * 10) / 10,
  })).filter(m => m.category === category).sort((x, y) => x.required - y.required);
  // Give each Mac a practical starting point, including a lighter fallback for long prompts.
  const starters = category === 'coding'
    ? ['qwen-3-coder-30b-a3b', 'qwen-2-5-coder-14b', 'qwen-2-5-coder-7b']
    : ['gemma-4-26b-a4b', 'gemma-4-12b', 'qwen-3-5-9b', 'llama-3-2-3b'];
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(['chat', 'coding'] as const).map(k => (
            <button key={k} type="button" aria-pressed={category === k} onClick={() => setCategory(k)}
              className="rounded-lg px-4 py-2 text-sm font-bold aria-pressed:bg-blue-600 aria-pressed:text-white">
              {labels[k]}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input className="size-4 accent-blue-600" type="checkbox" checked={long} onChange={e => setLong(e.target.checked)} />
          {labels.long} (32K+)
        </label>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {pair.map((mac, i) => (
          <div key={i} className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <b className="text-blue-600 dark:text-blue-400">{i ? 'B' : 'A'}</b>
              <select aria-label={i ? 'Mac B' : 'Mac A'} value={mac.slug} dir="ltr"
                onChange={e => (i ? setB : setA)(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent p-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-900">
                {macs.map(m => <option key={m.slug} value={m.slug}>{m.name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-xs" aria-live="polite">
              <span>{labels.budget} <b dir="ltr">{mac.budget} / {mac.ram} GB</b></span>
              <Link className="font-bold text-blue-700 hover:underline dark:text-blue-300" href={`/${lang}/device/${mac.slug}/`}>
                {labels.count} {rows.filter(r => r.required <= mac.budget).length}/{rows.length} <ArrowUpRight className="inline size-4" />
              </Link>
            </div>
            <div dir="ltr" className="flex gap-1" aria-hidden="true">
              {rows.map(r => <span key={r.slug} className={`h-2 flex-1 rounded-sm transition-colors ${r.required <= mac.budget ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`} />)}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {starters.flatMap(slug => rows.filter(m => m.slug === slug && m.required <= mac.budget))
                .slice(0, 2).map(m => (
                  <Link key={m.slug} href={`/${lang}/model/${m.slug}/`}
                    className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700 hover:underline dark:bg-blue-950 dark:text-blue-300">
                    {m.name.replace(' Instruct', '')} ↗
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
        <table className="w-full table-fixed text-start text-xs sm:text-sm">
          <thead className="bg-slate-100 dark:bg-slate-800">
            <tr><th className="w-[44%] px-3 py-3 text-start">{labels[category]}</th>
              {pair.map((mac,i) => <th key={i} className="p-2" dir="ltr">{i ? 'B' : 'A'} · {mac.ram} GB</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map(m => <tr key={m.slug} className="hover:bg-blue-50/60 dark:hover:bg-slate-800">
              <th scope="row" className="px-3 py-3 text-start font-medium [overflow-wrap:anywhere]">
                <Link href={`/${lang}/model/${m.slug}/`} className="font-bold text-blue-700 hover:underline dark:text-blue-300"><bdi>{m.name}</bdi></Link>
                <span dir="ltr" className="mt-1 block text-start text-xs text-slate-500 dark:text-slate-400">{m.required} GB · {m.quant}</span>
              </th>
              {pair.map((mac,i) => <td key={i} className="px-1 py-2 text-center tabular-nums">
                {m.required <= mac.budget ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    <Check className="inline size-4" /><span className="sr-only">{labels.fits}</span>
                    <bdi>~{mac.speeds[m.index]} tok/s</bdi>
                  </span>
                ) : <span className="text-slate-500 dark:text-slate-400"><span className="block text-xs">{labels.heavy}</span><Minus className="inline size-3" />
                  <bdi>{(m.required - mac.budget).toFixed(1)} GB</bdi></span>}
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
