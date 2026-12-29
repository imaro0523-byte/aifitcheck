'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import type { HardwareProfile, Locale, LocalModelSpec } from '@/types/schema';
import { calculateUsableMemoryGB, estimateInference } from '@/lib/calculator';
import { defaults, phoneFamily, type Family } from '@/lib/compare';

type Device = { slug: string; name: string; profile: HardwareProfile };
type Model = Pick<LocalModelSpec, 'slug' | 'name' | 'category' | 'minMemoryGB' | 'recommendedMemoryGB' |
  'longContextExtraGB' | 'workloadFactor' | 'speedUnit' | 'recommendedQuant'>;
type Props = {
  lang: Locale; family: Family; devices: Device[]; models: Model[];
  labels: { chat: string; coding: string; budget: string; long: string; fits: string;
    heavy: string; partial: string; count: string; ram: string; mobile: string; image: string; name: string };
};

export function HardwareCompare({ lang, family, devices, models, labels }: Props) {
  const [pair, setPair] = useState(defaults[family]);
  const [memory, setMemory] = useState([0,0]);
  const [task, setTask] = useState<'chat' | 'coding'>('chat');
  const [long, setLong] = useState(false);
  const mobile = phoneFamily(family);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const first = query.get('device') ?? query.get('mac');
    const second = query.get('compare');
    const [a,b] = defaults[family];
    const valid = (slug: string | null): slug is string => devices.some(d => d.slug === slug);
    setPair([valid(first) ? first : a, valid(second) ? second : first === b ? a : b]);
    setTask(query.get('task') === 'coding' && !mobile ? 'coding' : 'chat');
    setLong(query.get('context') === 'long' && !mobile);
  }, [family, devices, mobile]);

  const rows = models.filter(m => mobile || (task === 'chat' ? m.category !== 'coding' : m.category === 'coding'))
    .map(m => ({ ...m, minMemoryGB: Math.round((m.minMemoryGB + (long ? m.longContextExtraGB : 0)) * 100) / 100 }))
    .sort((x,y) => x.minMemoryGB - y.minMemoryGB);
  const cards = pair.map((slug,i) => {
    const device = devices.find(d => d.slug === slug) ?? devices[0];
    const profile = { ...device.profile, ramGB: memory[i] || device.profile.ramGB };
    const budget = calculateUsableMemoryGB(profile).usableMemoryGB;
    const results = rows.map(m => estimateInference(m,profile));
    return { device, profile, budget, results };
  });
  const starters = mobile ? ['gemma-4-e4b', 'qwen-3-5-4b-mobile', 'gemma-4-e2b-mobile', 'qwen-3-5-2b']
    : task === 'coding' ? ['qwen-3-coder-next', 'meta-muse-glimmer-1-5-30b', 'qwen-3-coder-30b-a3b', 'qwen-2-5-coder-14b', 'qwen-2-5-coder-7b']
    : ['mistral-5-nano-preview', 'qwen-4-35b-a3b', 'gemma-4-31b', 'qwen-3-8-27b', 'gemma-4-12b', 'qwen-3-5-9b', 'qwen-3-5-4b-mobile', 'qwen-3-5-2b'];
  return (
    <section className="space-y-4">
      {!mobile && <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(['chat', 'coding'] as const).map(k => (
            <button key={k} type="button" aria-pressed={task === k} onClick={() => setTask(k)}
              className="rounded-lg px-3 py-2 text-sm font-bold aria-pressed:bg-blue-600 aria-pressed:text-white">
              {labels[k]}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input className="size-4 accent-blue-600" type="checkbox" checked={long} onChange={e => setLong(e.target.checked)} />
          {labels.long} (32K+)
        </label>
      </div>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map(({ device, profile, budget, results }, i) => {
          const side = i ? 'B' : 'A';
          const discrete = profile.memoryType === 'dedicated-vram';
          const configurable = discrete || profile.architecture === 'integrated';
          const full = rows.filter(m => m.minMemoryGB <= budget);
          const picks = starters.flatMap(slug => full.filter(m => m.slug === slug)).slice(0,2);
          return (
          <div key={i} className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <b className="text-blue-600 dark:text-blue-400">{side}</b>
              <select aria-label={`${labels.name} ${side}`} value={device.slug} dir="ltr"
                onChange={e => {
                  setPair(i ? [pair[0],e.target.value] : [e.target.value,pair[1]]);
                  setMemory(memory.map((x,j) => i === j ? 0 : x));
                }}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent p-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-900">
                {devices.map(d => <option key={d.slug} value={d.slug}>{d.name}</option>)}
              </select>
            </div>
            {configurable && <label className="flex items-center justify-between gap-2 text-xs">
              {labels.ram}
              <select value={profile.ramGB} aria-label={`RAM ${side}`}
                className="rounded-md border border-slate-300 p-1.5 dark:border-slate-600 dark:bg-slate-900"
                onChange={e => setMemory(memory.map((x,j) => i === j ? Number(e.target.value) : x))}>
                {[8,12,16,24,32,48,64,96,128].map(gb => <option key={gb} value={gb}>{gb} GB</option>)}
              </select>
            </label>}
            <div className="flex flex-wrap justify-between gap-2 text-xs" aria-live="polite">
              <span>{labels.budget} <b dir="ltr">{budget} / {discrete ? profile.vramGB : profile.ramGB} GB</b></span>
              <Link className="font-bold text-blue-700 hover:underline dark:text-blue-300" href={`/${lang}/device/${device.slug}/`}>
                {labels.count} {results.filter(r => r.status !== 'too-heavy').length}/{rows.length} <ArrowUpRight className="inline size-4" />
              </Link>
            </div>
            <div dir="ltr" className="flex gap-1" aria-hidden="true">
              {results.map((r,j) => <span key={rows[j].slug} className={`h-2 flex-1 rounded-sm transition-colors ${r.status === 'too-heavy' ? 'bg-slate-200 dark:bg-slate-700' : r.status === 'partial-offload' ? 'bg-amber-500' : 'bg-emerald-500'}`} />)}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {(picks.length ? picks : full.slice(0,2)).map(m => (
                <Link key={m.slug} href={`/${lang}/model/${m.slug}/`}
                  className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700 hover:underline dark:bg-blue-950 dark:text-blue-300">
                  {m.name.replace(' Instruct', '')} ↗
                </Link>
              ))}
            </div>
          </div>
          );
        })}
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
        <table className="w-full table-fixed text-start text-xs sm:text-sm">
          <thead className="bg-slate-100 dark:bg-slate-800">
            <tr><th className="w-[42%] px-3 py-3 text-start">{mobile ? labels.mobile : labels[task]}</th>
              {cards.map(({profile},i) => <th key={i} className="p-2" dir="ltr">{i ? 'B' : 'A'} · {profile.memoryType === 'dedicated-vram' ? profile.vramGB : profile.ramGB} GB</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((m,j) => <tr key={m.slug} className="hover:bg-blue-50/60 dark:hover:bg-slate-800">
              <th scope="row" className="px-3 py-3 text-start font-medium [overflow-wrap:anywhere]">
                <Link href={`/${lang}/model/${m.slug}/`} className="font-bold text-blue-700 hover:underline dark:text-blue-300"><bdi>{m.name}</bdi></Link>
                <span dir="ltr" className="mt-1 block text-start text-xs text-slate-500 dark:text-slate-400">{m.minMemoryGB} GB · {m.recommendedQuant}</span>
              </th>
              {cards.map(({results,budget},i) => {
                const r = results[j];
                const partial = r.status === 'partial-offload';
                return <td key={i} className="px-1 py-2 text-center tabular-nums [overflow-wrap:anywhere]">
                  {r.status === 'too-heavy' ? (
                    <span className="text-slate-500 dark:text-slate-400"><span className="block text-xs">{labels.heavy}</span>
                      <bdi dir="ltr">−{(m.minMemoryGB - budget).toFixed(1)} GB</bdi></span>
                  ) : <span className={partial ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                    {partial ? <span className="block text-xs">{labels.partial}</span> : <><Check className="inline size-4" /><span className="sr-only">{labels.fits}</span></>}
                    <bdi>~{r.estimatedSpeed} {m.speedUnit}</bdi>
                  </span>}
                </td>;
              })}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
